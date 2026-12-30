from __future__ import annotations

from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import inspect, select
from sqlalchemy.orm import Session

from app.db.session import build_engine
from app.models import (
    Decision,
    ExecutionItem,
    ExecutionItemStatus,
    ExecutionItemType,
    Option,
    Project,
    ProjectEvent,
    ProjectStatus,
    RunStatus,
    User,
    WorkflowRun,
    WorkflowStage,
)

EXPECTED_TABLES = {
    "users",
    "projects",
    "workflow_runs",
    "options",
    "decisions",
    "execution_items",
    "project_events",
}


def test_alembic_upgrade_downgrade_and_cascade(tmp_path: Path) -> None:
    db_file = tmp_path / "migration_test.db"
    db_url = f"sqlite:///{db_file.as_posix()}"

    backend_dir = Path(__file__).resolve().parents[2]
    alembic_cfg = Config(str(backend_dir / "alembic.ini"))
    alembic_cfg.set_main_option("script_location", str(backend_dir / "app" / "db" / "migrations"))
    alembic_cfg.set_main_option("sqlalchemy.url", db_url)
    alembic_cfg.attributes["skip_settings_url"] = True

    command.upgrade(alembic_cfg, "head")

    engine = build_engine(db_url)
    inspector = inspect(engine)
    assert EXPECTED_TABLES.issubset(set(inspector.get_table_names()))

    with Session(engine) as session:
        user = User(email="alice@example.com", password_hash="hash", display_name="Alice")
        session.add(user)
        session.flush()

        project = Project(
            user_id=user.id,
            title="Launch Study Buddy",
            original_prompt="Help students study consistently.",
            status=ProjectStatus.UNDERSTAND,
            context_json={"objective": "Improve consistency"},
            context_confirmed=True,
            stale_stages_json=["explore"],
            challenge_state_json={"assumptions": {}},
        )
        session.add(project)
        session.flush()

        run = WorkflowRun(
            project_id=project.id,
            stage=WorkflowStage.UNDERSTAND,
            input_json={"prompt": "Help students"},
            output_json={"objective": "Improve consistency"},
            model_provider="demo",
            model_name="deterministic-v1",
            status=RunStatus.SUCCEEDED,
        )
        option = Option(
            project_id=project.id,
            title="Lightweight cohort",
            description="Run a small weekly study group.",
            rationale="Lowest risk first test.",
            benefits_json=["Fast feedback"],
            tradeoffs_json=["Manual effort"],
            prerequisites_json=["5 volunteers"],
            open_questions_json=["Will students return in week 2?"],
        )
        session.add_all([run, option])
        session.flush()

        decision = Decision(
            project_id=project.id,
            selected_option_id=option.id,
            decision_text="Pilot with 10 students.",
            rationale="Balances speed and learning.",
            criteria_json=[{"name": "Speed", "weight": "high"}],
            scenario_analysis_json={"best_case": "Strong retention"},
            confirmed_by_user=True,
        )
        milestone = ExecutionItem(
            project_id=project.id,
            item_type=ExecutionItemType.MILESTONE,
            title="Week 1 Pilot",
            description="Prepare the first cohort.",
            outcome="10 students signed up.",
            status=ExecutionItemStatus.TODO,
            position=0,
        )
        session.add_all([decision, milestone])
        session.flush()

        task = ExecutionItem(
            project_id=project.id,
            parent_id=milestone.id,
            item_type=ExecutionItemType.TASK,
            title="Draft invite message",
            description="Write a clear one-paragraph invite.",
            depends_on_json=[],
            status=ExecutionItemStatus.IN_PROGRESS,
            position=1,
        )
        event = ProjectEvent(
            project_id=project.id,
            event_type="project.created",
            payload_json={"title": project.title},
        )
        session.add_all([task, event])
        session.commit()

        # Verify UTC-aware timestamps returned and CASCADE removes dependent rows.
        assert project.created_at.tzinfo is not None

        session.delete(project)
        session.commit()

        assert session.scalars(select(WorkflowRun)).all() == []
        assert session.scalars(select(Option)).all() == []
        assert session.scalars(select(Decision)).all() == []
        assert session.scalars(select(ExecutionItem)).all() == []
        assert session.scalars(select(ProjectEvent)).all() == []

    engine.dispose()

    command.downgrade(alembic_cfg, "base")
    verify_engine = build_engine(db_url)
    remaining = set(inspect(verify_engine).get_table_names()) - {"alembic_version"}
    assert remaining == set()
    verify_engine.dispose()
