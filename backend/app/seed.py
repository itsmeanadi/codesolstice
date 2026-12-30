from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.session import SessionLocal
from app.db.types import utc_now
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

SAMPLE_TITLE = "[Sample] Campus Textbook Exchange"
SAMPLE_PROMPT = (
    "Our student club wants to help first-year engineering students buy and swap used textbooks "
    "before the semester starts, without spending money upfront. Should we build a web app or "
    "run a lightweight pilot first?"
)


def seed_demo_project_for_user(db: Session, user: User) -> Project:
    """Create one clearly labelled populated sample project idempotently."""
    existing = db.scalar(
        select(Project).where(Project.user_id == user.id, Project.title == SAMPLE_TITLE)
    )
    if existing is not None:
        return existing

    project = Project(
        user_id=user.id,
        title=SAMPLE_TITLE,
        original_prompt=SAMPLE_PROMPT,
        objective="Enable 25+ first-year students to swap textbooks before week 2 at zero cost.",
        status=ProjectStatus.EXECUTE,
        context_confirmed=True,
        stale_stages_json=[],
        context_json={
            "objective": (
                "Enable 25+ first-year students to swap textbooks before week 2 at zero cost."
            ),
            "current_knowledge": [
                "First-year courses use 5–6 standard textbooks costing a lot new.",
                "Students currently post sporadic messages in crowded WhatsApp groups.",
            ],
            "constraints": [
                "Zero club budget for hosting or paid marketing",
                "Two weeks before classes begin",
                "Student volunteers only have ~5 hours/week",
            ],
            "prior_attempts": [
                "Pinned spreadsheet last semester; lost momentum after 12 entries.",
            ],
            "success_criteria": [
                "At least 25 completed textbook handoffs by end of week 2",
                "Clear signal on whether students would use a dedicated tool next term",
            ],
            "unknowns": [
                "Whether sellers will update listings once a book is sold",
                "Best physical handoff point on campus to avoid no-shows",
            ],
            "clarification_history": [
                {
                    "id": "seed-q1",
                    "question": (
                        "Who specifically needs to benefit from this, and what outcome would "
                        "convince you it is working?"
                    ),
                    "why_it_matters": "Focuses options on a concrete audience and success signal.",
                    "answer": "First-year engineering students; 25+ real swaps before week 2.",
                    "skipped": False,
                    "not_sure": False,
                    "answered_at": utc_now().isoformat(),
                },
                {
                    "id": "seed-q2",
                    "question": "What is your biggest constraint right now?",
                    "why_it_matters": "Determines whether a manual pilot or app build fits.",
                    "answer": "Zero budget and 2 weeks before classes start.",
                    "skipped": False,
                    "not_sure": False,
                    "answered_at": utc_now().isoformat(),
                },
            ],
            "summary_for_user_confirmation": (
                "Goal: facilitate 25+ peer textbook swaps in 2 weeks with zero budget and "
                "5 volunteer hours/week. Sample seeded demo data for exploring Brainstorm."
            ),
            "is_demo_output": True,
        },
        challenge_state_json={
            "assumptions": {
                "0": {
                    "status": "needs_testing",
                    "note": "Poll 15 seniors tomorrow about books sitting on shelves.",
                },
                "1": {
                    "status": "accepted",
                    "note": "Library entrance is open daily and familiar to everyone.",
                },
            }
        },
    )
    db.add(project)
    db.flush()

    opt_pilot = Option(
        project_id=project.id,
        title="Concierge Swap Week (form + scheduled table)",
        description=(
            "Collect listings via a simple form, match pairs manually once a day, and host a "
            "single 2-hour campus library handoff window."
        ),
        rationale="Tests real demand and handoff friction before writing any software.",
        benefits_json=[
            "Launches in 48 hours at zero cost",
            "Eliminates flaky chat coordination with a single meetup window",
            "Reveals real supply/demand mismatch immediately",
        ],
        tradeoffs_json=[
            "Requires manual matching by volunteers",
            "Limited to students free during the handoff window",
        ],
        prerequisites_json=["Permission for one table outside the library", "2 volunteers"],
        open_questions_json=["Will seniors bring books before getting paid?"],
        is_selected=True,
        is_rejected=False,
        is_user_edited=False,
    )
    opt_app = Option(
        project_id=project.id,
        title="Dedicated textbook listing web app",
        description=(
            "Build a searchable React + FastAPI catalog with filters by course code, condition, "
            "and direct contact."
        ),
        rationale="Repeatable across semesters and easier to browse than chat threads.",
        benefits_json=[
            "Reusable asset for future semesters",
            "Self-serve filtering by subject and price",
        ],
        tradeoffs_json=[
            "Tight 2-week timeline increases bug and empty-catalog risk",
            "Does not solve physical no-shows on its own",
        ],
        prerequisites_json=["Dedicated dev sprint", "Early seed inventory of 30+ books"],
        open_questions_json=["Will students remember to mark sold items?"],
        is_selected=True,
        is_rejected=False,
        is_user_edited=False,
    )
    opt_club = Option(
        project_id=project.id,
        title="Partner with department WhatsApp admins",
        description=(
            "Publish a structured daily digest post inside existing official class groups rather "
            "than launching a new destination."
        ),
        rationale="Goes straight to where students already check notices daily.",
        benefits_json=["Zero adoption friction", "Instant reach to hundreds of students"],
        tradeoffs_json=["Depends on admin approval", "Messages scroll away quickly"],
        prerequisites_json=["Buy-in from 2–3 branch coordinators"],
        open_questions_json=["Do admins allow buy/sell posts?"],
        is_selected=False,
        is_rejected=False,
        is_user_edited=False,
    )
    db.add_all([opt_pilot, opt_app, opt_club])
    db.flush()

    db.add(
        WorkflowRun(
            project_id=project.id,
            stage=WorkflowStage.CHALLENGE,
            input_json={"task": "challenge", "seed": True},
            output_json={
                "assumptions": [
                    {
                        "statement": "Seniors still have intact textbooks they want to sell.",
                        "importance": "high",
                        "test": "Run a 24-hour poll in 2 senior class groups before building.",
                        "evidence_status": "unverified",
                    },
                    {
                        "statement": "A central campus handoff point avoids most no-shows.",
                        "importance": "medium",
                        "test": "Schedule 1 test window outside the main library.",
                        "evidence_status": "user_provided",
                    },
                ],
                "evidence_gaps": [
                    "No confirmed inventory count from seniors yet.",
                    "Unclear which course codes have the highest shortage.",
                ],
                "risks": [
                    {
                        "description": "Empty marketplace effect — buyers arrive before listings.",
                        "likelihood": "high",
                        "impact": "high",
                        "mitigation": "Collect 20 seller listings before inviting buyers.",
                    },
                    {
                        "description": "Unlisted sold books frustrate late buyers.",
                        "likelihood": "medium",
                        "impact": "medium",
                        "mitigation": "Use a 48-hour expiry and manual check-in before handoff.",
                    },
                ],
                "counterarguments": [
                    "Students may already trade smoothly inside hostel groups or with seniors.",
                    "PDFs reduce demand for physical books in some theory subjects.",
                ],
                "questions_to_resolve": [
                    "Which 5 subjects account for 80% of physical textbook demand?",
                    "If only 8 swaps happen, would a web app next term still make sense?",
                ],
            },
            model_provider="demo",
            model_name="sample-seed-v1",
            status=RunStatus.SUCCEEDED,
            duration_ms=0,
        )
    )

    db.add(
        WorkflowRun(
            project_id=project.id,
            stage=WorkflowStage.DECIDE,
            input_json={"task": "decide", "seed": True},
            output_json={
                "criteria": [
                    {"name": "Speed to launch", "note": "Two-week deadline before classes"},
                    {"name": "Zero budget fit", "note": "No hosting or promo spend"},
                    {"name": "Learning value", "note": "Tests real swaps before coding"},
                ],
                "comparisons": [
                    {
                        "option_id": str(opt_pilot.id),
                        "strengths": ["Ready in 48 hours", "Fixes meetup friction"],
                        "weaknesses": ["Manual matching takes volunteer hours"],
                        "tradeoffs": ["Trades automation for speed and zero cost."],
                    },
                    {
                        "option_id": str(opt_app.id),
                        "strengths": ["Reusable next term", "Clean course-code filtering"],
                        "weaknesses": ["Slow to launch", "Risks empty catalog"],
                        "tradeoffs": ["Trades immediate learning for long-term structure."],
                    },
                ],
                "scenarios": {
                    "best_case": (
                        "25+ swaps complete smoothly; the club learns exact book demand and "
                        "builds a tight v1 web app for next semester with proven users."
                    ),
                    "base_case": (
                        "12–18 swaps complete with minor scheduling delays, revealing which "
                        "branch actually needs the exchange most."
                    ),
                    "worst_case": (
                        "Low seller supply shows physical book demand is smaller than assumed — "
                        "saving weeks of unnecessary web app development."
                    ),
                },
                "recommendation": (
                    "If launching before week 2 at zero cost is the priority, start with "
                    "Concierge Swap Week and build the web app only if 20+ swaps succeed."
                ),
                "uncertainties": [
                    "Actual willingness of seniors to drop books off at a fixed time.",
                ],
            },
            model_provider="demo",
            model_name="sample-seed-v1",
            status=RunStatus.SUCCEEDED,
            duration_ms=0,
        )
    )

    db.add(
        Decision(
            project_id=project.id,
            selected_option_id=opt_pilot.id,
            decision_text=(
                "Run Concierge Swap Week first; build a web app only if 20+ swaps happen."
            ),
            rationale=(
                "Hits the 2-week deadline at zero budget while producing real evidence for next "
                "semester."
            ),
            criteria_json=[
                {"name": "Speed to launch"},
                {"name": "Zero budget fit"},
                {"name": "Learning value"},
            ],
            scenario_analysis_json={
                "best_case": "25+ swaps prove demand for a v1 app next term.",
                "base_case": "12–18 swaps highlight highest-demand subjects.",
                "worst_case": "Low demand saves weeks of wasted coding.",
            },
            is_active=True,
            confirmed_by_user=True,
            confirmed_at=utc_now(),
        )
    )

    ms1 = ExecutionItem(
        project_id=project.id,
        item_type=ExecutionItemType.MILESTONE,
        title="Supply first: collect 20 listings",
        description="",
        outcome="20 verified senior books listed before inviting buyers.",
        depends_on_json=[],
        status=ExecutionItemStatus.IN_PROGRESS,
        position=0,
    )
    ms2 = ExecutionItem(
        project_id=project.id,
        item_type=ExecutionItemType.MILESTONE,
        title="Host the swap window",
        description="",
        outcome="Matched pairs complete exchanges smoothly outside the library.",
        depends_on_json=[],
        status=ExecutionItemStatus.TODO,
        position=3,
    )
    db.add_all([ms1, ms2])
    db.flush()

    db.add_all(
        [
            ExecutionItem(
                project_id=project.id,
                parent_id=ms1.id,
                item_type=ExecutionItemType.TASK,
                title="Create 4-field Google Form for book listings",
                description="Subject code, condition, asking price, and WhatsApp handle.",
                depends_on_json=[],
                status=ExecutionItemStatus.DONE,
                position=1,
            ),
            ExecutionItem(
                project_id=project.id,
                parent_id=ms1.id,
                item_type=ExecutionItemType.TASK,
                title="Poll senior groups for available textbooks",
                description="Target 3rd and 5th semester branch groups first.",
                depends_on_json=["Create 4-field Google Form for book listings"],
                status=ExecutionItemStatus.IN_PROGRESS,
                position=2,
            ),
            ExecutionItem(
                project_id=project.id,
                parent_id=ms2.id,
                item_type=ExecutionItemType.TASK,
                title="Reserve one table outside the main library",
                description="Confirm a 2-hour slot with student affairs.",
                depends_on_json=[],
                status=ExecutionItemStatus.TODO,
                position=4,
            ),
            ExecutionItem(
                project_id=project.id,
                parent_id=ms2.id,
                item_type=ExecutionItemType.TASK,
                title="Track completed swaps and debrief",
                description="Decide whether next semester warrants a dedicated web app.",
                depends_on_json=["Reserve one table outside the main library"],
                status=ExecutionItemStatus.TODO,
                position=5,
            ),
            ExecutionItem(
                project_id=project.id,
                item_type=ExecutionItemType.OPEN_QUESTION,
                title="Which 5 subjects account for most physical textbook demand?",
                description="",
                depends_on_json=[],
                status=ExecutionItemStatus.TODO,
                position=6,
            ),
        ]
    )

    db.add(
        WorkflowRun(
            project_id=project.id,
            stage=WorkflowStage.EXECUTE,
            input_json={"task": "execute", "seed": True},
            output_json={
                "first_next_action": (
                    "Share the 4-field listing form in 2 senior branch groups to gather the "
                    "first 10 books before promoting to freshmen."
                ),
            },
            model_provider="demo",
            model_name="sample-seed-v1",
            status=RunStatus.SUCCEEDED,
            duration_ms=0,
        )
    )

    db.add(
        ProjectEvent(
            project_id=project.id,
            event_type="project.seeded_sample",
            payload_json={"title": SAMPLE_TITLE},
        )
    )
    db.commit()
    db.refresh(project)
    return project


def main() -> None:
    settings = get_settings()
    if not settings.demo_mode:
        print("Skipping seed: DEMO_MODE is false.")
        return
    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.email == "demo@brainstorm.local"))
        if user is None:
            user = User(
                email="demo@brainstorm.local",
                password_hash=None,
                display_name="Demo Thinker",
                is_demo=True,
            )
            db.add(user)
            db.commit()
            db.refresh(user)
        project = seed_demo_project_for_user(db, user)
        print(f"Seeded sample project: {project.title} ({project.id})")


if __name__ == "__main__":
    main()
