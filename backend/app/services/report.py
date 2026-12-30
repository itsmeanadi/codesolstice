from __future__ import annotations

from uuid import UUID

from sqlalchemy.orm import Session

from app.schemas.workflow import (
    ChallengeResponse,
    DecisionRecordResponse,
    ExecuteStateResponse,
    OptionResponse,
    ReportResponse,
)
from app.services.projects import get_owned_project
from app.services.workflow import list_options
from app.services.workflow_stages import (
    get_challenge_state,
    get_decide_state,
    get_execute_state,
)


def _render_markdown(
    *,
    title: str,
    original_prompt: str,
    objective: str | None,
    context_summary: dict[str, object],
    options: list[OptionResponse],
    challenge: ChallengeResponse,
    decision: DecisionRecordResponse | None,
    execution: ExecuteStateResponse,
) -> str:
    lines: list[str] = [f"# {title}", "", "## Original Prompt", original_prompt, ""]

    if objective:
        lines.extend(["## Objective", objective, ""])

    lines.append("## Context Summary")
    for label, key in (
        ("Current knowledge", "current_knowledge"),
        ("Constraints", "constraints"),
        ("Prior attempts", "prior_attempts"),
        ("Success criteria", "success_criteria"),
        ("Open unknowns", "unknowns"),
    ):
        items = context_summary.get(key)
        if isinstance(items, list) and items:
            lines.append(f"### {label}")
            for entry in items:
                lines.append(f"- {entry}")
            lines.append("")

    if options:
        lines.append("## Explored Approaches")
        for opt in options:
            tag = (
                " *(Shortlisted)*"
                if opt.is_selected
                else (" *(Set aside)*" if opt.is_rejected else "")
            )
            lines.append(f"### {opt.title}{tag}")
            lines.append(opt.description)
            if opt.rationale:
                lines.append(f"\n**Why this could work:** {opt.rationale}")
            if opt.benefits:
                lines.append("\n**Benefits:** " + "; ".join(opt.benefits))
            if opt.tradeoffs:
                lines.append("**Trade-offs:** " + "; ".join(opt.tradeoffs))
            lines.append("")

    if challenge.has_review and challenge.review is not None:
        lines.append("## Critical Review")
        if challenge.review.assumptions:
            lines.append("### Key Assumptions")
            for idx, assumption in enumerate(challenge.review.assumptions):
                ann = challenge.assumption_annotations.get(str(idx), {})
                status_tag = ann.get("status", "needs_review").replace("_", " ")
                lines.append(
                    f"- **[{assumption.importance} · {status_tag}]** {assumption.statement}"
                )
                if assumption.test:
                    lines.append(f"  - Test: {assumption.test}")
                if ann.get("note"):
                    lines.append(f"  - Note: {ann['note']}")
            lines.append("")
        if challenge.review.risks:
            lines.append("### Risks & Mitigations")
            for risk in challenge.review.risks:
                lines.append(
                    f"- **({risk.likelihood} likelihood / {risk.impact} impact)** "
                    f"{risk.description} — *Mitigation:* {risk.mitigation}"
                )
            lines.append("")
        if challenge.review.counterarguments:
            lines.append("### Counterarguments")
            for ca in challenge.review.counterarguments:
                lines.append(f"- {ca}")
            lines.append("")
        if challenge.review.evidence_gaps:
            lines.append("### Evidence Gaps")
            for gap in challenge.review.evidence_gaps:
                lines.append(f"- {gap}")
            lines.append("")

    lines.append("## Confirmed Decision")
    if decision is not None:
        lines.append(decision.decision_text)
        if decision.rationale:
            lines.append(f"\n**Rationale:** {decision.rationale}")
    else:
        lines.append("_No decision confirmed yet._")
    lines.append("")

    if execution.items or execution.first_next_action:
        lines.append("## Execution Plan")
        if execution.first_next_action:
            lines.append(f"**First next action:** {execution.first_next_action}")
            lines.append("")
        milestones = [i for i in execution.items if i.item_type == "milestone"]
        tasks = [i for i in execution.items if i.item_type == "task"]
        questions = [i for i in execution.items if i.item_type == "open_question"]
        for ms in milestones:
            lines.append(f"### {ms.title}")
            if ms.outcome:
                lines.append(f"*Outcome:* {ms.outcome}")
            for task in [t for t in tasks if t.parent_id == ms.id]:
                mark = "x" if task.status == "done" else " "
                due = f" *(due {task.due_date})*" if task.due_date else ""
                lines.append(f"- [{mark}] {task.title}{due}")
            lines.append("")
        if questions:
            lines.append("### Unresolved Questions")
            for q in questions:
                lines.append(f"- {q.title}")
            lines.append("")

    lines.append("---")
    lines.append("_Generated by Brainstorm — You stay in control of every decision._")
    return "\n".join(lines)


def build_project_report(db: Session, user_id: UUID, project_id: UUID) -> ReportResponse:
    project = get_owned_project(db, user_id, project_id)
    options = list_options(db, user_id, project_id)
    challenge = get_challenge_state(db, user_id, project_id)
    decide_state = get_decide_state(db, user_id, project_id)
    execution = get_execute_state(db, user_id, project_id)
    ctx = project.context_json if isinstance(project.context_json, dict) else {}

    markdown = _render_markdown(
        title=project.title,
        original_prompt=project.original_prompt,
        objective=project.objective,
        context_summary=ctx,
        options=options,
        challenge=challenge,
        decision=decide_state.active_decision,
        execution=execution,
    )
    return ReportResponse(
        project_id=project.id,
        title=project.title,
        status=project.status.value,
        original_prompt=project.original_prompt,
        objective=project.objective,
        context_confirmed=project.context_confirmed,
        context_summary=ctx,
        options=options,
        challenge=challenge,
        decision=decide_state.active_decision,
        execution=execution,
        markdown=markdown,
    )
