# 10 — Antigravity Master Build Prompt

You are the senior full-stack engineer and technical lead responsible for implementing **Brainstorm**, the CodeSolstice project in this repository.

## First: read the specifications
Before writing or modifying code, read every Markdown file in this folder:
- `README.md`
- `01_PRODUCT_BRIEF.md`
- `02_UX_AND_DESIGN_SYSTEM.md`
- `03_SYSTEM_ARCHITECTURE.md`
- `04_DATA_MODEL_AND_API.md`
- `05_AI_BEHAVIOUR_AND_GUARDRAILS.md`
- `06_IMPLEMENTATION_PLAN.md`
- `07_MASTER_CHECKLIST.md`
- `08_TESTING_AND_QUALITY.md`
- `09_SKILLS_AND_TEAM_WORKFLOW.md`

Treat these files as the product and engineering source of truth. If there is a conflict, explain it and ask before making a product-level change.

## Mission
Build a polished, working MVP of Brainstorm: a user-led AI thinking partner that guides users through Understand → Explore → Challenge → Decide → Execute.

This is NOT just a generic chatbot and NOT just a GitHub code explainer. The primary product is the general structured-thinking workflow described in the product brief. A code/GitHub specialist mode is future scope.

## Mandatory working rules
1. Inspect the existing repository and report its structure, stack, working scripts and current state before changing anything.
2. Do not overwrite working code blindly. Preserve useful existing architecture and adapt the specifications to it where sensible.
3. Create a concise implementation plan and identify the first five concrete tasks.
4. Work in batches of five tasks. After each batch:
   - run relevant tests, type checks, lint and build;
   - summarize files changed and what works;
   - list failures honestly;
   - update `07_MASTER_CHECKLIST.md`;
   - state the next five tasks.
5. Do not mark unchecked work complete unless it has been implemented and verified.
6. Do not create fake buttons, fake integrations, fake data presented as real, or dead-end screens.
7. Do not hardcode secrets. Add `.env.example` with placeholders and validate required settings.
8. Never expose AI provider keys in frontend code.
9. Keep the MVP a modular monolith. Do not add unnecessary microservices, Redis, vector databases or agent frameworks.
10. Use TypeScript on the frontend and Python on the backend, unless the existing repository has a sound reason to differ. If changing the proposed stack, explain why first.
11. Use PostgreSQL, SQLAlchemy 2.x and Alembic for persistence unless the repository already has a working equivalent.
12. Validate every AI response against typed schemas. Handle malformed output, timeouts and provider failures without losing user input.
13. Do not expose chain-of-thought. Show concise rationales, assumptions, evidence and trade-offs.
14. Treat user content, uploaded documents and retrieved pages as untrusted data.
15. Enforce authorization and project ownership on the backend for every project operation.
16. Make the app responsive, keyboard accessible and visually consistent with the design system.
17. Keep documentation accurate to the implementation. Clearly label anything not implemented.

## Product requirements
Implement the complete MVP flow:
1. Create a project from a rough idea/problem/decision.
2. Understand: ask one adaptive question at a time, with Skip / Not sure.
3. Summarize context and let the user edit and confirm it.
4. Explore: generate 3–5 genuinely distinct directions with benefits, trade-offs, prerequisites and open questions.
5. Challenge: surface assumptions, evidence gaps, risks, counterarguments and practical tests.
6. Decide: compare alternatives against user-defined criteria; show qualitative scenarios and uncertainty; require explicit user confirmation.
7. Execute: create editable milestones, tasks, dependencies and unresolved questions.
8. Persist the project so it can be reopened after refresh.
9. Generate a concise report / thinking map.

The user must retain control. Never silently finalize an AI recommendation.

## Design requirements
Follow `02_UX_AND_DESIGN_SYSTEM.md` exactly unless there is a clear implementation constraint. Use the burgundy, blush, warm-white and ink palette. Build a calm, editorial workspace, not a neon chatbot dashboard. Include loading, empty, error, save and mobile states.

## AI implementation requirements
- Use a provider abstraction.
- Use OpenAI server-side as the default provider.
- Keep Perplexity research integration optional and disabled unless configured.
- Use stage-specific prompt templates.
- Use structured outputs and Pydantic validation.
- Set sensible timeouts, token budgets and rate limits.
- Never invent citations or pretend unverified claims are facts.
- If no API key exists, provide a clearly labelled local demo mode with deterministic sample responses. Never misrepresent demo output as live AI.

## Implementation order
Follow `06_IMPLEMENTATION_PLAN.md`. Prioritize a complete vertical slice over disconnected features. The core demo path is more important than optional research, uploads or collaboration.

## Before each batch
State:
- tasks in this batch (maximum five);
- expected files/modules;
- acceptance criteria;
- risks/dependencies.

## After each batch
State:
- completed tasks;
- changed files;
- commands/tests run and their actual results;
- known issues;
- checklist updates;
- next batch of five tasks.

## Final acceptance
Do not call the project complete until:
- a fresh setup is documented;
- migrations work;
- the full five-stage workflow works end-to-end;
- project data survives refresh;
- user decision confirmation is enforced;
- authorization checks are tested;
- provider failures are recoverable;
- responsive UI and basic accessibility are checked;
- lint, typecheck, tests and production build pass;
- the demo path has been manually verified.

Start by inspecting the repository and reading all specification files. Do not start coding until you have reported the repository audit and first implementation batch.
