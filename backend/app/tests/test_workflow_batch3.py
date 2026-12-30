from __future__ import annotations

import json
from collections.abc import Callable
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.errors import AppError
from app.db.base import Base
from app.db.session import build_engine
from app.models import Project, RunStatus, User, WorkflowRun, WorkflowStage
from app.schemas.workflow import UnderstandQuestionOutput
from app.services.ai.base import AIProviderError, RawAIResponse
from app.services.ai.orchestration import run_structured_task
from app.tests.conftest import register_user


class _FakeProvider:
    name = "fake"
    model_name = "fake-v1"

    def __init__(self, responses: list[RawAIResponse | Exception]) -> None:
        self._responses = responses
        self.calls = 0

    def complete_json(
        self,
        *,
        task: str,
        system_prompt: str,
        user_prompt: str,
        context: dict[str, Any],
    ) -> RawAIResponse:
        item = self._responses[self.calls]
        self.calls += 1
        if isinstance(item, Exception):
            raise item
        return item


def _setup_project_db() -> tuple[Session, Settings, Project]:
    cfg = Settings(
        app_env="test",
        database_url="sqlite:///:memory:",
        session_secret="test-secret-with-at-least-32-characters",
        demo_mode=True,
    )
    engine = build_engine(cfg.database_url)
    Base.metadata.create_all(engine)
    db = Session(engine)
    user = User(email="t@example.com", password_hash="x", display_name="T")
    db.add(user)
    db.flush()
    proj = Project(
        user_id=user.id,
        title="Study App",
        original_prompt="Help students build a daily study habit.",
    )
    db.add(proj)
    db.commit()
    return db, cfg, proj


def test_orchestrator_retries_once_on_malformed_json_then_succeeds() -> None:
    db, cfg, proj = _setup_project_db()
    provider = _FakeProvider(
        [
            RawAIResponse(content="{not valid json", provider="fake", model="fake-v1"),
            RawAIResponse(
                content=json.dumps(
                    {
                        "question": "Who is your target group?",
                        "why_it_matters": "Narrows scope.",
                        "ready_for_summary": False,
                    }
                ),
                provider="fake",
                model="fake-v1",
                prompt_tokens=10,
                completion_tokens=15,
            ),
        ]
    )
    out, run, is_demo = run_structured_task(
        db=db,
        settings=cfg,
        project_id=proj.id,
        stage=WorkflowStage.UNDERSTAND,
        task="understand_question",
        user_prompt="prompt",
        context={},
        schema=UnderstandQuestionOutput,
        provider_override=provider,
    )
    assert provider.calls == 2
    assert not is_demo
    assert out.question == "Who is your target group?"
    assert run.status == RunStatus.SUCCEEDED
    assert run.prompt_tokens == 10
    db.close()


def test_orchestrator_stops_after_one_repair_and_handles_provider_timeout() -> None:
    db, cfg, proj = _setup_project_db()
    bad_provider = _FakeProvider(
        [
            RawAIResponse(content="nope", provider="fake", model="fake-v1"),
            RawAIResponse(content="still nope", provider="fake", model="fake-v1"),
        ]
    )
    with pytest.raises(AppError) as exc_info:
        run_structured_task(
            db=db,
            settings=cfg,
            project_id=proj.id,
            stage=WorkflowStage.UNDERSTAND,
            task="understand_question",
            user_prompt="prompt",
            context={},
            schema=UnderstandQuestionOutput,
            provider_override=bad_provider,
        )
    assert bad_provider.calls == 2
    assert exc_info.value.code == "AI_INVALID_OUTPUT"

    timeout_provider = _FakeProvider([AIProviderError("AI_TIMEOUT", "Timed out.", status_code=504)])
    with pytest.raises(AppError) as timeout_exc:
        run_structured_task(
            db=db,
            settings=cfg,
            project_id=proj.id,
            stage=WorkflowStage.UNDERSTAND,
            task="understand_question",
            user_prompt="prompt",
            context={},
            schema=UnderstandQuestionOutput,
            provider_override=timeout_provider,
        )
    assert timeout_exc.value.code == "AI_TIMEOUT"
    runs = db.query(WorkflowRun).all()
    assert {r.error_code for r in runs} == {"AI_INVALID_OUTPUT", "AI_TIMEOUT"}
    db.close()


def test_understand_and_explore_end_to_end_demo_flow(
    make_client: Callable[..., TestClient],
) -> None:
    client = make_client(demo_mode=True)
    headers = register_user(client)

    created = client.post(
        "/api/v1/projects",
        json={
            "title": "Campus Study Rooms",
            "original_prompt": "Students struggle to find quiet group study space before exams.",
        },
        headers=headers,
    )
    project_id = created.json()["id"]

    # Ask Q1, answer it.
    q1 = client.post(f"/api/v1/projects/{project_id}/understand/questions", headers=headers)
    assert q1.status_code == 200
    assert q1.json()["is_demo_output"] is True
    assert q1.json()["question"]

    a1 = client.post(
        f"/api/v1/projects/{project_id}/understand/answers",
        json={
            "question_id": q1.json()["question_id"],
            "question": q1.json()["question"],
            "answer": "Undergrad exam groups finding a room in under 5 minutes.",
        },
        headers=headers,
    )
    assert a1.status_code == 200

    # Ask Q2, skip it.
    q2 = client.post(f"/api/v1/projects/{project_id}/understand/questions", headers=headers)
    assert q2.status_code == 200
    assert q2.json()["question"] != q1.json()["question"]
    skip = client.post(
        f"/api/v1/projects/{project_id}/understand/answers",
        json={"question": q2.json()["question"], "skipped": True},
        headers=headers,
    )
    assert skip.status_code == 200

    # Generate summary, edit & confirm.
    summary = client.post(f"/api/v1/projects/{project_id}/understand/summarize", headers=headers)
    assert summary.status_code == 200
    ctx = summary.json()["context_json"]
    assert ctx["objective"]
    assert len(ctx["unknowns"]) >= 1

    confirm = client.put(
        f"/api/v1/projects/{project_id}/context",
        json={
            "objective": "Help exam groups find quiet space in 5 minutes.",
            "current_knowledge": ctx["current_knowledge"],
            "constraints": ["Zero budget for hardware sensors"],
            "prior_attempts": [],
            "success_criteria": ["20 groups use it during midterms"],
            "unknowns": ctx["unknowns"],
            "summary_for_user_confirmation": ctx["summary_for_user_confirmation"],
            "confirm": True,
        },
        headers=headers,
    )
    assert confirm.status_code == 200
    assert confirm.json()["context_confirmed"] is True
    assert confirm.json()["status"] == "explore"

    # Explore generates 4 distinct directions.
    explored = client.post(f"/api/v1/projects/{project_id}/explore", headers=headers)
    assert explored.status_code == 200
    options = explored.json()["options"]
    assert 3 <= len(options) <= 5
    assert explored.json()["is_demo_output"] is True

    # Edit & shortlist first option; verify regeneration preserves it.
    first_id = options[0]["id"]
    edited = client.patch(
        f"/api/v1/projects/{project_id}/options/{first_id}",
        json={"title": "My custom pilot plan", "is_selected": True},
        headers=headers,
    )
    assert edited.status_code == 200
    assert edited.json()["is_user_edited"] is True
    assert edited.json()["is_selected"] is True

    regen = client.post(f"/api/v1/projects/{project_id}/explore", headers=headers)
    assert regen.status_code == 200
    titles = [o["title"] for o in regen.json()["options"]]
    assert "My custom pilot plan" in titles

    # Updating confirmed context after options exist flags downstream stages stale.
    re_edit = client.put(
        f"/api/v1/projects/{project_id}/context",
        json={
            "objective": "Updated objective after exploring.",
            "current_knowledge": [],
            "constraints": ["Only 2 weeks left"],
            "prior_attempts": [],
            "success_criteria": [],
            "unknowns": [],
            "summary_for_user_confirmation": "Updated summary.",
            "confirm": True,
        },
        headers=headers,
    )
    assert re_edit.status_code == 200
    assert "explore" in re_edit.json()["stale_stages"]
