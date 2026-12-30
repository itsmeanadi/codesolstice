from __future__ import annotations

from collections.abc import Callable

from fastapi.testclient import TestClient

from app.tests.conftest import csrf_headers


def test_complete_five_stage_flow_and_report_export(
    make_client: Callable[..., TestClient],
) -> None:
    client = make_client(demo_mode=True)

    # 1. Enter demo workspace
    demo = client.post("/api/v1/auth/demo")
    assert demo.status_code == 200
    headers = csrf_headers(client)

    # 2. Create project
    prompt = (
        "Should our student club build a campus textbook exchange web app or run it on Discord?"
    )
    proj = client.post(
        "/api/v1/projects",
        json={"title": "Textbook Exchange Strategy", "original_prompt": prompt},
        headers=headers,
    )
    assert proj.status_code == 201
    pid = proj.json()["id"]

    # 3. Understand: ask Q1, answer, ask Q2, skip, summarize, confirm
    q1 = client.post(f"/api/v1/projects/{pid}/understand/questions", headers=headers).json()
    assert q1["question"]
    client.post(
        f"/api/v1/projects/{pid}/understand/answers",
        json={
            "question_id": q1["question_id"],
            "question": q1["question"],
            "answer": "First-year engineering students trading 100+ books before semester start.",
        },
        headers=headers,
    )
    q2 = client.post(f"/api/v1/projects/{pid}/understand/questions", headers=headers).json()
    client.post(
        f"/api/v1/projects/{pid}/understand/answers",
        json={"question": q2["question"], "skipped": True},
        headers=headers,
    )
    summarized = client.post(f"/api/v1/projects/{pid}/understand/summarize", headers=headers)
    assert summarized.status_code == 200
    ctx = summarized.json()["context_json"]

    confirmed = client.put(
        f"/api/v1/projects/{pid}/context",
        json={
            "objective": "Help first-year students trade used textbooks before week 2.",
            "current_knowledge": ctx["current_knowledge"],
            "constraints": ["Zero budget and 2-week deadline"],
            "prior_attempts": [],
            "success_criteria": ["30 successful swaps in first month"],
            "unknowns": ctx["unknowns"],
            "summary_for_user_confirmation": ctx["summary_for_user_confirmation"],
            "confirm": True,
        },
        headers=headers,
    )
    assert confirmed.status_code == 200
    assert confirmed.json()["status"] == "explore"

    # 4. Explore: generate 4 directions, shortlist first
    explored = client.post(f"/api/v1/projects/{pid}/explore", headers=headers)
    assert explored.status_code == 200
    options = explored.json()["options"]
    assert 3 <= len(options) <= 5
    chosen_opt_id = options[0]["id"]
    client.patch(
        f"/api/v1/projects/{pid}/options/{chosen_opt_id}",
        json={"is_selected": True},
        headers=headers,
    )

    # 5. Challenge: run critical review & annotate assumption
    challenged = client.post(
        f"/api/v1/projects/{pid}/challenge",
        json={"focus_note": "Student adoption before midterms"},
        headers=headers,
    )
    assert challenged.status_code == 200
    assert len(challenged.json()["review"]["assumptions"]) >= 2
    assert len(challenged.json()["review"]["risks"]) >= 2
    assert len(challenged.json()["review"]["counterarguments"]) >= 1

    annotated = client.patch(
        f"/api/v1/projects/{pid}/challenge/assumptions",
        json={"index": 0, "status": "needs_testing", "note": "Ask 5 freshmen tomorrow"},
        headers=headers,
    )
    assert annotated.status_code == 200
    assert annotated.json()["assumption_annotations"]["0"]["status"] == "needs_testing"

    # 6. Execute MUST be rejected before decision is confirmed
    premature_exec = client.post(f"/api/v1/projects/{pid}/execute/generate", headers=headers)
    assert premature_exec.status_code == 409
    assert premature_exec.json()["error"]["code"] == "DECISION_REQUIRED"

    # 7. Decide: compare options, reject unconfirmed decision, then explicitly confirm
    compared = client.post(
        f"/api/v1/projects/{pid}/decide/compare",
        json={
            "criteria": ["Speed to launch", "Zero budget fit", "Ease of switching"],
            "option_ids": [options[0]["id"], options[1]["id"]],
        },
        headers=headers,
    )
    assert compared.status_code == 200
    assert compared.json()["comparison"]["scenarios"]["best_case"]
    assert compared.json()["active_decision"] is None

    unconfirmed = client.post(
        f"/api/v1/projects/{pid}/decide/confirm",
        json={
            "selected_option_id": chosen_opt_id,
            "decision_text": "Start with a manual concierge pilot.",
            "rationale": "Fastest test with zero budget.",
            "confirmed_by_user": False,
        },
        headers=headers,
    )
    assert unconfirmed.status_code == 400

    decided = client.post(
        f"/api/v1/projects/{pid}/decide/confirm",
        json={
            "selected_option_id": chosen_opt_id,
            "decision_text": "Start with a manual concierge pilot for 15 students.",
            "rationale": "Validates demand in 1 week before writing app code.",
            "confirmed_by_user": True,
        },
        headers=headers,
    )
    assert decided.status_code == 200
    assert decided.json()["active_decision"]["confirmed_by_user"] is True

    # 8. Execute: generate plan, add custom task, mark a task done
    planned = client.post(f"/api/v1/projects/{pid}/execute/generate", headers=headers)
    assert planned.status_code == 200
    exec_data = planned.json()
    assert exec_data["first_next_action"]
    milestones = [i for i in exec_data["items"] if i["item_type"] == "milestone"]
    tasks = [i for i in exec_data["items"] if i["item_type"] == "task"]
    assert len(milestones) >= 2
    assert len(tasks) >= 4

    updated_task = client.patch(
        f"/api/v1/projects/{pid}/execution-items/{tasks[0]['id']}",
        json={"status": "done"},
        headers=headers,
    )
    assert updated_task.status_code == 200
    assert updated_task.json()["status"] == "done"

    added = client.post(
        f"/api/v1/projects/{pid}/execution-items",
        json={
            "parent_id": milestones[0]["id"],
            "item_type": "task",
            "title": "Post pilot sign-up in freshman chat",
        },
        headers=headers,
    )
    assert added.status_code == 201

    # 9. Reopen project report & verify Markdown export contains every stage
    report = client.get(f"/api/v1/projects/{pid}/report")
    assert report.status_code == 200
    r_json = report.json()
    assert r_json["context_confirmed"] is True
    assert r_json["decision"]["confirmed_by_user"] is True
    md = r_json["markdown"]
    for heading in (
        "# Textbook Exchange Strategy",
        "## Original Prompt",
        "## Explored Approaches",
        "## Critical Review",
        "## Confirmed Decision",
        "## Execution Plan",
    ):
        assert heading in md
    assert "Start with a manual concierge pilot for 15 students." in md
    assert "[x]" in md
