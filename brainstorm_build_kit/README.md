# Brainstorm — Product & Build Kit

**Tagline:** Think independently. Question deeply. Turn ideas into action.

This folder is the implementation source of truth for building the CodeSolstice project described in the supplied six-slide proposal.

## Product in one sentence
Brainstorm is a user-led AI thinking partner that first understands a person's objective and constraints, then explores multiple possibilities, challenges assumptions, helps compare trade-offs, and turns the user's chosen direction into an actionable plan.

## Read these files in order
1. `01_PRODUCT_BRIEF.md` — product vision, users, MVP scope and non-goals.
2. `02_UX_AND_DESIGN_SYSTEM.md` — UI structure, interaction rules, colors, typography and accessibility.
3. `03_SYSTEM_ARCHITECTURE.md` — components, data flow, deployment and security boundaries.
4. `04_DATA_MODEL_AND_API.md` — database entities and API contract.
5. `05_AI_BEHAVIOUR_AND_GUARDRAILS.md` — system behaviour, prompt strategy, safety and quality rules.
6. `06_IMPLEMENTATION_PLAN.md` — phased build plan and acceptance criteria.
7. `07_MASTER_CHECKLIST.md` — executable task checklist.
8. `08_TESTING_AND_QUALITY.md` — test strategy and definition of done.
9. `09_SKILLS_AND_TEAM_WORKFLOW.md` — required skills, ownership and collaboration.
10. `10_ANTIGRAVITY_BUILD_PROMPT.md` — paste this into Antigravity after opening the project folder.

## Important product decision
The proposal is a **general-purpose structured thinking and decision-support product**, not merely a GitHub code explainer. GitHub/code verification can be a future specialist mode, but it is not the MVP's central workflow.

## Proposed stack (aligned with proposal)
- Frontend: React + TypeScript + Tailwind CSS
- Backend: Python + FastAPI
- Database: PostgreSQL
- AI: OpenAI API behind a provider abstraction
- Optional research provider: Perplexity API, only when explicitly enabled for a research step
- Frontend hosting: Vercel
- Backend hosting: Render (or another container-friendly host)

Do not add Redis, Celery, vector databases, microservices, or a complex agent framework to the MVP without a demonstrated requirement.

## Build principles
- Build a working vertical slice before adding breadth.
- Keep the user in control. AI proposes; the user decides.
- Never fabricate evidence, citations, or confidence.
- Ask one useful question at a time and allow skipping.
- Persist project context and decisions with clear user controls.
- Keep secrets server-side; never expose provider API keys to the browser.
- Use migrations, typed contracts, tests, and clear error states.
- Do not claim an integration works until it has been run and verified.

## MVP demo path
1. Create a workspace/project.
2. Enter a problem, idea or decision.
3. Complete a short context-discovery conversation.
4. Review at least three genuinely different possible directions.
5. Select a direction and inspect assumptions, risks and counterarguments.
6. Compare alternatives and a simple best/base/worst-case scenario.
7. Confirm a decision.
8. Generate an execution plan with milestones, tasks, dependencies and unresolved questions.
9. Reopen the project and see its saved thinking map.

## Status
These documents specify the intended product and implementation. They are not evidence that the application has already been built.
