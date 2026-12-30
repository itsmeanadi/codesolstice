from __future__ import annotations

import json
from typing import Any

from app.services.ai.base import RawAIResponse

_QUESTION_BANK = [
    (
        "Who specifically needs to benefit from this, and what outcome would convince you "
        "in the next few weeks that it is working?",
        "Knowing the target audience and concrete success signal keeps options focused instead "
        "of generic.",
    ),
    (
        "What is your biggest constraint right now — time, budget, skills, reach, or existing "
        "commitments?",
        "Constraints determine whether a lightweight manual test or a larger build is realistic.",
    ),
    (
        "What have you already tried, researched, or ruled out so far?",
        "Surfacing prior attempts prevents repeating ideas that already fell short.",
    ),
]


def _short(text: str, limit: int = 110) -> str:
    cleaned = " ".join(text.split())
    return cleaned if len(cleaned) <= limit else cleaned[: limit - 1].rstrip() + "…"


class DemoProvider:
    """Clearly labelled deterministic local provider used only when DEMO_MODE=true."""

    name = "demo"
    model_name = "deterministic-demo-v1"

    def complete_json(
        self,
        *,
        task: str,
        system_prompt: str,  # noqa: ARG002
        user_prompt: str,  # noqa: ARG002
        context: dict[str, Any],
    ) -> RawAIResponse:
        if task == "understand_question":
            payload = self._understand_question(context)
        elif task == "understand_summary":
            payload = self._understand_summary(context)
        elif task == "explore":
            payload = self._explore(context)
        elif task == "challenge":
            payload = self._challenge(context)
        elif task == "decide":
            payload = self._decide(context)
        elif task == "execute":
            payload = self._execute(context)
        elif task == "assistant":
            payload = self._assistant(context)
        else:
            payload = {"error": f"Unsupported demo task: {task}"}

        return RawAIResponse(
            content=json.dumps(payload),
            provider=self.name,
            model=self.model_name,
            prompt_tokens=0,
            completion_tokens=0,
        )

    def _understand_question(self, context: dict[str, Any]) -> dict[str, Any]:
        history = context.get("clarification_history", [])
        asked = len(history) if isinstance(history, list) else 0
        if asked >= len(_QUESTION_BANK):
            return {
                "question": None,
                "why_it_matters": (
                    "You have answered or skipped the key discovery prompts. Generate a summary "
                    "to review and edit."
                ),
                "ready_for_summary": True,
            }
        question, reason = _QUESTION_BANK[asked]
        return {
            "question": question,
            "why_it_matters": reason,
            "ready_for_summary": False,
        }

    def _understand_summary(self, context: dict[str, Any]) -> dict[str, Any]:
        title = str(context.get("title") or "Untitled project")
        original = str(context.get("original_prompt") or "")
        history = context.get("clarification_history", [])

        answers: list[dict[str, Any]] = history if isinstance(history, list) else []
        knowledge: list[str] = [f"Initial focus: {_short(original, 140)}"]
        constraints: list[str] = []
        prior_attempts: list[str] = []
        success_criteria: list[str] = []
        unknowns: list[str] = []

        for idx, item in enumerate(answers):
            q_text = str(item.get("question") or "")
            ans = str(item.get("answer") or "").strip()
            if item.get("skipped") or item.get("not_sure") or not ans:
                unknowns.append(f"Still open: {_short(q_text, 95)}")
                continue
            if idx == 0:
                success_criteria.append(ans)
            elif idx == 1:
                constraints.append(ans)
            elif idx == 2:
                prior_attempts.append(ans)
            else:
                knowledge.append(ans)

        if not constraints:
            constraints.append("Not specified yet — edit to add time, budget, or skill limits.")
        if not prior_attempts:
            unknowns.append("No prior attempts recorded yet.")
        if not success_criteria:
            unknowns.append("Concrete success metric not yet confirmed.")

        objective = f"Make clear, testable progress on: {title}."
        if success_criteria:
            objective = f"{title}: {_short(success_criteria[0], 140)}"

        summary = (
            f"Working on '{title}' starting from: \"{_short(original, 160)}\" "
            f"Recorded {len([a for a in answers if a.get('answer')])} answer(s) and "
            f"{len(unknowns)} open unknown(s). Please review and edit anything before exploring "
            "directions. (Demo mode summary — no live AI key configured.)"
        )

        return {
            "objective": objective,
            "current_knowledge": knowledge,
            "constraints": constraints,
            "prior_attempts": prior_attempts,
            "success_criteria": success_criteria,
            "unknowns": unknowns,
            "summary_for_user_confirmation": summary,
        }

    def _explore(self, context: dict[str, Any]) -> dict[str, Any]:
        title = str(context.get("title") or "this idea")
        ctx = context.get("context", {}) if isinstance(context.get("context"), dict) else {}
        constraints = ctx.get("constraints") or []
        first_constraint = str(constraints[0]).strip().rstrip(".") if constraints else ""
        constraint_note = (
            "your current constraints"
            if not first_constraint or first_constraint.lower().startswith("not specified")
            else _short(first_constraint, 80).rstrip(".")
        )
        focus_note = str(context.get("focus_note") or "").strip()
        extra = f" Focused on: {_short(focus_note, 90)}." if focus_note else ""

        return {
            "needs_more_context": False,
            "message": (
                "Generated 4 distinct starting directions in deterministic local demo mode "
                "(no live OpenAI key configured)." + extra
            ),
            "options": [
                {
                    "title": f"Manual concierge pilot for {title}",
                    "approach": (
                        "Run the core experience manually for a tiny group (5–15 people) using "
                        "existing tools like forms, chat, or a shared sheet before building "
                        "software."
                    ),
                    "rationale": (
                        "Fastest way to learn whether people actually care while respecting "
                        f"{constraint_note}."
                    ),
                    "benefits": [
                        "Almost zero build cost and fastest feedback loop",
                        "Directly reveals real user friction before committing engineering time",
                        "Easy to stop, adjust, or pivot after one week",
                    ],
                    "tradeoffs": [
                        "Does not scale without manual effort",
                        "May feel less polished than a dedicated tool",
                    ],
                    "prerequisites": [
                        "Clear offer or promise for the first cohort",
                        "Access to 5–15 target users willing to try it",
                    ],
                    "open_questions": [
                        "Will users take action without automated reminders?",
                        "Which step creates the most drop-off manually?",
                    ],
                },
                {
                    "title": "Focused single-feature web MVP",
                    "approach": (
                        "Build a narrow web app that solves only the single highest-friction step "
                        "in your workflow, leaving secondary features out of v1."
                    ),
                    "rationale": (
                        "Balances real usability and product feel against limited build time."
                    ),
                    "benefits": [
                        "Repeatable experience that demonstrates the core concept clearly",
                        "Easier for new users to try independently",
                        "Creates a foundation you can iterate on immediately",
                    ],
                    "tradeoffs": [
                        "Slower to validate than a manual pilot",
                        "Risk of building the wrong slice if assumptions remain untested",
                    ],
                    "prerequisites": [
                        "Confirmed definition of the single core user flow",
                        "Time to ship and test one thin end-to-end slice",
                    ],
                    "open_questions": [
                        "What is the smallest feature set people still find genuinely useful?",
                        "How will you bring the first users in once built?",
                    ],
                },
                {
                    "title": "Partner with an existing community or channel",
                    "approach": (
                        "Embed your solution inside a group, club, class, or workflow people "
                        "already visit rather than asking them to adopt a new destination."
                    ),
                    "rationale": (
                        "Addresses distribution risk early — many good ideas stall on adoption, "
                        "not execution."
                    ),
                    "benefits": [
                        "Lower user-acquisition friction through existing trust",
                        "Immediate feedback from real recurring interactions",
                        "Lets you validate demand before investing heavily in branding",
                    ],
                    "tradeoffs": [
                        "Dependent on a partner's schedule, rules, and incentives",
                        "Less control over presentation and customization",
                    ],
                    "prerequisites": [
                        "One approachable community organizer or stakeholder",
                        "Clear value proposition for the host community",
                    ],
                    "open_questions": [
                        "What makes the host say yes instead of seeing it as extra work?",
                        "Can you own direct learnings for future iterations?",
                    ],
                },
                {
                    "title": "Reframe or narrow to a sharper wedge",
                    "approach": (
                        "Split the broad goal into one specific, high-urgency sub-problem and "
                        "design a bolder, opinionated experiment around only that slice."
                    ),
                    "rationale": (
                        "A smaller, urgent wedge often unlocks momentum when a broad vision feels "
                        "overwhelming."
                    ),
                    "benefits": [
                        "Stronger clarity and differentiation",
                        "Cuts scope dramatically while testing a memorable hypothesis",
                    ],
                    "tradeoffs": [
                        "Leaves adjacent use cases out for now",
                        "Requires deciding which segment matters most first",
                    ],
                    "prerequisites": [
                        "Willingness to temporarily say no to secondary audiences",
                    ],
                    "open_questions": [
                        "Which sub-group experiences the pain most frequently?",
                        "Would solving just that slice still feel meaningful?",
                    ],
                },
            ],
        }

    def _challenge(self, context: dict[str, Any]) -> dict[str, Any]:
        title = str(context.get("title") or "this idea")
        selected = context.get("options", [])
        target_name = (
            str(selected[0].get("title"))
            if isinstance(selected, list) and selected and isinstance(selected[0], dict)
            else title
        )
        return {
            "assumptions": [
                {
                    "statement": (
                        f"Target users feel the pain behind '{_short(title, 60)}' strongly enough "
                        "to try a new habit or workflow right away."
                    ),
                    "importance": "high",
                    "test": (
                        "Talk to 5 real people in your audience and ask what they actually did "
                        "the last time this problem came up — avoid hypothetical 'would you "
                        "use it'."
                    ),
                    "evidence_status": "unverified",
                },
                {
                    "statement": (
                        f"The approach '{_short(target_name, 60)}' can deliver value with the "
                        "time and resources you currently have."
                    ),
                    "importance": "high",
                    "test": (
                        "Time-box a tiny proof step for 48 hours and log the exact friction "
                        "points before committing to a full build."
                    ),
                    "evidence_status": "unverified",
                },
                {
                    "statement": (
                        "Early users will understand the value immediately without heavy "
                        "hand-holding or incentives."
                    ),
                    "importance": "medium",
                    "test": (
                        "Show a one-paragraph pitch or rough mockup to 3 strangers and ask them "
                        "to explain back what it does and who it is for."
                    ),
                    "evidence_status": "unverified",
                },
            ],
            "evidence_gaps": [
                "No verified user interviews or usage data are attached yet.",
                "Retention beyond the first week or session has not been tested.",
                "Alternative workarounds users already tolerate are still undocumented.",
            ],
            "risks": [
                {
                    "description": (
                        "Building too much before testing whether anyone actively asks for "
                        "the solution."
                    ),
                    "likelihood": "high",
                    "impact": "high",
                    "mitigation": (
                        "Start with the smallest testable slice and define a clear signal to "
                        "keep, adjust, or stop."
                    ),
                },
                {
                    "description": (
                        "Initial curiosity fades after launch, leaving low repeat engagement."
                    ),
                    "likelihood": "medium",
                    "impact": "high",
                    "mitigation": (
                        "Tie the workflow to a recurring real-world trigger instead of expecting "
                        "people to remember on their own."
                    ),
                },
                {
                    "description": (
                        "Scope expands as edge cases appear, delaying concrete feedback."
                    ),
                    "likelihood": "medium",
                    "impact": "medium",
                    "mitigation": (
                        "Keep a written 'later' list for nice-to-have ideas until the core "
                        "loop works end-to-end."
                    ),
                },
            ],
            "counterarguments": [
                (
                    "People may already have a 'good enough' workaround (chat groups, "
                    "spreadsheets, asking friends) and won't switch unless the new option is "
                    "markedly easier."
                ),
                (
                    "If the problem happens only occasionally, a dedicated tool may create more "
                    "friction than value."
                ),
            ],
            "questions_to_resolve": [
                "What evidence would make you pause or pivot this approach?",
                "Who is the single most skeptical stakeholder, and what is their main objection?",
                "Which constraint is truly fixed versus self-imposed?",
            ],
        }

    def _decide(self, context: dict[str, Any]) -> dict[str, Any]:
        options = context.get("options", [])
        raw_criteria = context.get("criteria", [])
        criteria_names = (
            [str(c) for c in raw_criteria if str(c).strip()]
            if isinstance(raw_criteria, list) and raw_criteria
            else ["Speed to learn", "Fit with constraints", "Long-term leverage"]
        )

        comparisons: list[dict[str, Any]] = []
        for idx, opt in enumerate(options if isinstance(options, list) else []):
            if not isinstance(opt, dict):
                continue
            benefits = opt.get("benefits") or ["Clear path to test core hypothesis"]
            tradeoffs = opt.get("tradeoffs") or ["Requires deliberate scoping"]
            comparisons.append(
                {
                    "option_id": str(opt.get("id")),
                    "strengths": [str(b) for b in benefits[:3]],
                    "weaknesses": [str(t) for t in tradeoffs[:2]],
                    "tradeoffs": [
                        (
                            "Optimizes for fast real-world signal over polish."
                            if idx == 0
                            else "Balances repeatable structure against longer upfront setup."
                        )
                    ],
                }
            )

        lead_title = (
            str(options[0].get("title"))
            if isinstance(options, list) and options and isinstance(options[0], dict)
            else "your shortlisted option"
        )
        return {
            "criteria": [
                {"name": name, "note": "User-selected qualitative lens (no artificial score)."}
                for name in criteria_names
            ],
            "comparisons": comparisons,
            "scenarios": {
                "best_case": (
                    f"If early validation confirms real demand, '{_short(lead_title, 70)}' "
                    "builds quick momentum, surfaces concrete user language, and earns trust for "
                    "the next iteration."
                ),
                "base_case": (
                    "Progress is uneven at first: some assumptions hold, one or two steps create "
                    "unexpected friction, and a focused refinement cycle is needed after initial "
                    "feedback."
                ),
                "worst_case": (
                    "Users stay with existing habits despite interest in the concept. Because "
                    "scope stays contained, you capture that learning early without sunk-cost "
                    "burnout."
                ),
            },
            "recommendation": (
                f"If speed to learning under current constraints matters most, starting with "
                f"'{_short(lead_title, 70)}' minimizes risk while keeping later options open. "
                "If a polished, repeatable demonstration matters more, favor the more structured "
                "MVP path. This is conditional — confirm whichever direction matches your goals."
            ),
            "uncertainties": [
                "Actual user follow-through has not been observed yet (demo mode analysis).",
                "Resource and schedule trade-offs depend on priorities only you can weigh.",
            ],
        }

    def _execute(self, context: dict[str, Any]) -> dict[str, Any]:
        decision_text = str(context.get("decision_text") or "your confirmed direction")
        unknowns = context.get("unresolved_questions", [])
        open_q = (
            [str(q) for q in unknowns[:5] if str(q).strip()]
            if isinstance(unknowns, list) and unknowns
            else []
        )
        if not open_q:
            open_q = [
                "What specific signal will confirm the first test succeeded?",
                "What scope can safely wait until after initial feedback?",
            ]

        return {
            "milestones": [
                {
                    "title": "Define the smallest credible test",
                    "outcome": (
                        "Clear success signal, scoped workflow, and 5 real target participants "
                        "ready to try it."
                    ),
                    "tasks": [
                        {
                            "title": "Write a one-paragraph experiment brief",
                            "description": (
                                f"Summarize '{_short(decision_text, 90)}', who it is for, and what "
                                "evidence would validate or disconfirm it."
                            ),
                            "depends_on": [],
                        },
                        {
                            "title": "Identify 5 concrete people to test with",
                            "description": (
                                "List specific classmates, peers, or users experiencing the "
                                "problem today — no abstract personas."
                            ),
                            "depends_on": ["Write a one-paragraph experiment brief"],
                        },
                    ],
                },
                {
                    "title": "Build and run the first slice",
                    "outcome": "Users complete the core flow once and leave candid feedback.",
                    "tasks": [
                        {
                            "title": "Prepare the minimal working version",
                            "description": (
                                "Create only the essential steps needed to run the test; defer "
                                "polish and secondary features."
                            ),
                            "depends_on": ["Write a one-paragraph experiment brief"],
                        },
                        {
                            "title": "Observe first 3–5 sessions directly",
                            "description": (
                                "Note where people hesitate, drop off, or find unexpected value "
                                "without leading their answers."
                            ),
                            "depends_on": [
                                "Identify 5 concrete people to test with",
                                "Prepare the minimal working version",
                            ],
                        },
                    ],
                },
                {
                    "title": "Review evidence and decide next step",
                    "outcome": "Evidence-backed choice to iterate, expand, or pivot.",
                    "tasks": [
                        {
                            "title": "Update assumptions against observed results",
                            "description": (
                                "Compare what actually happened against the key assumptions "
                                "flagged in Challenge."
                            ),
                            "depends_on": ["Observe first 3–5 sessions directly"],
                        },
                        {
                            "title": "Commit to one focused follow-up cycle",
                            "description": (
                                "Pick the single biggest bottleneck to fix next, or archive what "
                                "did not resonate."
                            ),
                            "depends_on": ["Update assumptions against observed results"],
                        },
                    ],
                },
            ],
            "unresolved_questions": open_q,
            "first_next_action": (
                "Draft the one-paragraph experiment brief describing the smallest version of "
                f"'{_short(decision_text, 75)}' and how you will measure whether it helps."
            ),
        }

    def _assistant(self, context: dict[str, Any]) -> dict[str, Any]:
        query = str(context.get("message") or "").strip().lower()
        stage = str(context.get("active_stage") or "understand").lower()
        title = _short(str(context.get("title") or "this project"), 60)
        objective = str(context.get("objective") or "").strip()
        constraints = list(context.get("constraints") or [])
        options = list(context.get("options") or [])
        challenge_summary = str(context.get("top_assumption") or "").strip()
        counterarg = str(context.get("top_counterargument") or "").strip()
        decision_text = str(context.get("decision_text") or "").strip()
        first_action = str(context.get("first_next_action") or "").strip()

        if any(k in query for k in ("risk", "weak", "assum", "fail", "break", "challenge")):
            lead = (
                f"Your riskiest unverified bet right now: \"{challenge_summary}\""
                if challenge_summary
                else (
                    f"In '{title}', the biggest risk is committing to build "
                    "before verifying demand."
                )
            )
            extra = (
                f" Counterargument to answer honestly: {counterarg}"
                if counterarg
                else " Try a 24–48 hour low-cost proof before expanding scope."
            )
            return {
                "reply": lead + extra,
                "suggested_prompts": [
                    "How do I test that cheaply?",
                    "Compare my top options",
                ],
            }

        if any(k in query for k in ("compare", "option", "choose", "decide", "which", "better")):
            if options:
                names = ", ".join(_short(str(o), 40) for o in options[:3])
                rec = (
                    f"Right now you're weighing: {names}. "
                    + (
                        f"Your confirmed direction is '{_short(decision_text, 90)}'. "
                        if decision_text
                        else (
                            "Anchor on speed-to-learn versus long-term leverage, "
                            "then confirm one choice in Decide. "
                        )
                    )
                    + (f"Key constraint: {constraints[0]}." if constraints else "")
                )
            else:
                rec = (
                    f"No options exist for '{title}' yet. "
                    "Fill your context summary and proceed to Explore — "
                    "I'll push 3–4 distinct directions into the center pane."
                )
            return {
                "reply": rec.strip(),
                "suggested_prompts": [
                    "What's my biggest risk?",
                    "What should I do first?",
                ],
            }

        if any(k in query for k in ("next", "first", "start", "plan", "do", "step", "execute")):
            if first_action:
                reply = f"Start here: {first_action}"
            elif stage == "understand":
                reply = (
                    "Answer or skip one discovery prompt, review the editable objective, and click "
                    "'Confirm context & explore'. "
                    "I'll send distinct option cards straight into Explore."
                )
            elif stage == "explore":
                reply = (
                    "Shortlist the 1–2 directions that fit your constraints best, then continue to "
                    "Challenge so I can surface assumptions and counterarguments."
                )
            elif stage == "challenge":
                reply = (
                    "Mark high-importance assumptions as 'Needs testing' or 'Accepted', answer the "
                    "counterarguments honestly, then move to Decide to confirm your call."
                )
            else:
                reply = (
                    "Confirm your chosen direction in Decide so Execute can turn it into concrete "
                    "milestones and tasks."
                )
            return {
                "reply": reply,
                "suggested_prompts": [
                    "What's my biggest risk?",
                    "Summarize my progress",
                ],
            }

        if any(k in query for k in ("summar", "progress", "where", "status", "recap")):
            parts = [f"Working on '{title}' (currently in {stage.title()})."]
            if objective:
                parts.append(f"Objective: {_short(objective, 110)}.")
            if options:
                parts.append(f"{len(options)} option(s) explored.")
            if decision_text:
                parts.append(f"Confirmed decision: {_short(decision_text, 90)}.")
            if first_action:
                parts.append(f"First action: {_short(first_action, 90)}.")
            return {
                "reply": " ".join(parts),
                "suggested_prompts": ["What should I do first?", "What's my biggest risk?"],
            }

        # Helpful default grounded reply
        constraint_line = (
            f" Keeping your constraint in mind ({_short(str(constraints[0]), 70)}),"
            if constraints
            else ""
        )
        return {
            "reply": (
                f"Good question for {stage.title()}.{constraint_line} anchor every choice on your "
                f"objective{': ' + _short(objective, 90) if objective else ' inside ' + title}. "
                "Ask me to critique your riskiest assumption, "
                "compare options, or outline the next step."
            ),
            "suggested_prompts": [
                "What's my biggest risk?",
                "Compare my top options",
                "What should I do first?",
            ],
        }
