# 06 — Implementation Plan

## Delivery strategy
Build in vertical slices. Every phase should leave the application runnable. Do not start with all screens or all AI prompts in parallel.

## Phase 0 — Repository and decisions
- [ ] Inspect the existing repository before changing files.
- [ ] Record current framework, package manager, scripts and deployment state.
- [ ] Decide auth approach: secure email/password or OAuth; demo mode only for local/demo use.
- [ ] Confirm environment and hosting choices.
- [ ] Create architecture decision records for any deviation from this kit.

**Exit criteria:** clean local setup documented; no secrets committed; frontend and backend start successfully.

## Phase 1 — Foundation
- [ ] Create React + TypeScript + Tailwind frontend.
- [ ] Create FastAPI backend.
- [ ] Configure PostgreSQL and SQLAlchemy.
- [ ] Configure Alembic migrations.
- [ ] Add Pydantic settings and environment validation.
- [ ] Add health/readiness endpoints.
- [ ] Add linting, formatting and tests.
- [ ] Add typed API client and shared error handling.

**Exit criteria:** frontend calls backend health endpoint; database migration runs; CI checks pass.

## Phase 2 — App shell and project CRUD
- [ ] Implement design tokens and responsive app shell.
- [ ] Implement dashboard and project creation.
- [ ] Implement project list/detail/update/archive/delete.
- [ ] Implement authentication and server-side ownership checks.
- [ ] Add empty, loading, error and retry states.

**Exit criteria:** user can securely create, reopen, edit and delete a project without AI.

## Phase 3 — Understand / context engine
- [ ] Implement one-question-at-a-time context discovery.
- [ ] Implement skip/not-sure.
- [ ] Save answers incrementally.
- [ ] Generate structured context summary.
- [ ] Allow user edits and confirmation.
- [ ] Preserve original prompt and context versions.

**Exit criteria:** project context survives refresh and can be corrected by the user.

## Phase 4 — Explore
- [ ] Implement AI provider interface.
- [ ] Implement OpenAI provider server-side.
- [ ] Implement typed exploration schema.
- [ ] Generate 3–5 distinct options.
- [ ] Render option cards with benefits/trade-offs/prerequisites.
- [ ] Allow user selection, edits and rejection.
- [ ] Persist outputs and run metadata.

**Exit criteria:** an idea produces multiple useful options; invalid provider output fails safely.

## Phase 5 — Challenge
- [ ] Implement assumptions and evidence gaps.
- [ ] Implement risks, counterarguments and disconfirming questions.
- [ ] Let user mark assumptions as accepted, rejected or needs testing.
- [ ] Add evidence labels: user-provided, sourced, unverified.
- [ ] Add practical validation experiments.

**Exit criteria:** user can inspect and edit a structured critical review.

## Phase 6 — Decide
- [ ] Let user set comparison criteria.
- [ ] Compare up to three options.
- [ ] Add qualitative best/base/worst-case scenarios.
- [ ] Present recommendation conditionally with uncertainty.
- [ ] Require explicit user confirmation.
- [ ] Persist decision history.

**Exit criteria:** no AI output can silently become a confirmed user decision.

## Phase 7 — Execute and report
- [ ] Generate milestones and tasks.
- [ ] Capture dependencies and unresolved questions.
- [ ] Allow task editing/status updates.
- [ ] Build thinking map / final report.
- [ ] Add copy/export function.
- [ ] Add a clear first next action.

**Exit criteria:** user can leave and return to a saved plan.

## Phase 8 — Hardening and demo
- [ ] Add rate limits and request size limits.
- [ ] Review CORS, cookies, CSRF and security headers.
- [ ] Verify project ownership on every endpoint.
- [ ] Add structured logs and request IDs.
- [ ] Test provider timeout and malformed output paths.
- [ ] Test mobile and keyboard accessibility.
- [ ] Seed a demo project with clearly labelled sample data.
- [ ] Run full end-to-end demo from a fresh account.
- [ ] Prepare a 3–5 minute demo script.

**Exit criteria:** clean demo works from start to finish; no secrets or debug traces exposed.

## Suggested sprint order
### Sprint 1
Phase 0, Phase 1 and first half of Phase 2.

### Sprint 2
Finish Phase 2 and implement Phase 3.

### Sprint 3
Implement Phase 4 and Phase 5.

### Sprint 4
Implement Phase 6 and Phase 7.

### Sprint 5
Phase 8, polish, demo rehearsal and bug fixing.

Adjust sprint duration to the event deadline and actual team availability. Do not pretend the schedule is fixed before confirming the deadline.

## Prioritization rule
If time becomes tight, protect this demo path:
Create project → Understand → Explore → Challenge → Decide → Execute → reopen saved project.

Cut optional research, file uploads, collaboration and advanced analytics before cutting persistence, user confirmation, error handling or core workflow quality.
