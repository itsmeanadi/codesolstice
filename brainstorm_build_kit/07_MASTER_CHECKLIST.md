# 07 — Master Build Checklist

Use this as the single progress checklist. Mark items only after implementation and verification.

## Product and planning
- [x] Existing repository inspected and documented.
- [x] MVP scope agreed.
- [x] No unapproved scope expansion.
- [x] Architecture decisions documented. (SQLite dev/test + PostgreSQL prod; Argon2id + HttpOnly cookie + CSRF; approved schema extensions.)
- [x] Demo workflow agreed.

## Engineering foundation
- [x] Frontend starts locally. *(Verified via `vite build`, `vitest`, and dev server smoke check in Batch 1.)*
- [x] Backend starts locally. *(Verified via `uvicorn` serving `/health` and `/ready` in Batch 1.)*
- [ ] PostgreSQL connection works. *(Offline PostgreSQL DDL compiled cleanly via `alembic upgrade head --sql`; live PostgreSQL instance not yet provisioned in this environment.)*
- [x] Alembic migration applies on empty database. *(Verified upgrade, ORM persistence, UTC timestamps, FK cascade delete, and downgrade on empty SQLite DB; PG DDL verified offline.)*
- [x] Environment variables validated at startup.
- [x] `.env.example` exists with placeholders only.
- [x] `.env` and secrets are gitignored.
- [x] Lint, format, typecheck and test scripts work. *(`ruff`, `mypy`, `pytest`, `eslint`, `tsc --noEmit`, `vitest`, `vite build` pass.)*
- [ ] CI runs checks on pull requests. *(`.github/workflows/ci.yml` added; not yet executed on GitHub Actions.)*

## Security
- [x] No secrets in source code or frontend bundle.
- [x] Authentication approach is secure and documented. *(Argon2id + signed HttpOnly `SameSite=Lax` cookies + double-submit CSRF; demo mode gated by `DEMO_MODE=true` and rejected in production.)*
- [x] Passwords hashed with a modern password hash if passwords are used. *(Argon2id, verified in `test_auth.py`.)*
- [x] Ownership enforced on all project endpoints. *(Verified in `test_projects.py`: User B receives 404 on User A's project.)*
- [x] CORS allowlist configured.
- [x] CSRF protection configured if cookie auth is used. *(Verified on logout and project mutations in `test_auth.py` & `test_projects.py`.)*
- [x] Rate limits on auth and AI endpoints. *(Auth and AI endpoint rate limits active.)*
- [x] Input and output size limits. *(Request max bytes, Pydantic field limits, and `openai_max_output_tokens` cap active.)*
- [x] Safe error responses; no stack traces to clients.
- [x] User content rendered safely. *(React JSX escaping; no raw HTML injection.)*
- [x] Data deletion path implemented. *(`DELETE /api/v1/projects/{id}` and `DELETE /api/v1/me` cascade dependent rows.)*
- [x] Logs avoid secrets and unnecessary sensitive content.

## Project management
- [x] Create project.
- [x] List projects.
- [x] Open project.
- [x] Edit project title/context. *(Title, objective, and structured context summary editable.)*
- [x] Archive project.
- [x] Delete project and dependent data.
- [x] Save state visible to user.
- [x] Refresh does not lose saved work.

## Understand
- [x] Initial user problem preserved verbatim.
- [x] One question per turn.
- [x] Questions adapt to prior answers.
- [x] Skip/not-sure works.
- [x] Context summary generated.
- [x] User can edit summary.
- [x] User confirms context before exploration.
- [x] Unknowns are explicit.

## Explore
- [x] 3–5 options generated when context supports them.
- [x] Options are materially different.
- [x] Benefits shown.
- [x] Trade-offs shown.
- [x] Prerequisites shown.
- [x] Open questions shown.
- [x] User can edit/select/reject options.
- [x] Options persist.

## Challenge
- [x] Key assumptions identified.
- [x] Evidence gaps labelled.
- [x] Risks include mitigations.
- [x] Counterarguments are credible.
- [x] Disconfirming questions included.
- [x] User can annotate assumption status.
- [x] No fabricated citations or facts.

## Decide
- [x] User can define comparison criteria.
- [x] Alternatives compared transparently.
- [x] No arbitrary numeric score presented as objective truth.
- [x] Scenarios are qualitative unless inputs support numbers.
- [x] Uncertainty displayed.
- [x] Recommendation is conditional on user priorities.
- [x] Explicit confirmation required.
- [x] Decision history persisted.

## Execute
- [x] Milestones generated.
- [x] Tasks generated.
- [x] Dependencies represented.
- [x] Due dates not invented.
- [x] User can edit tasks. *(Add, delete, and status updates implemented; inline title editing optional.)*
- [x] Task statuses update.
- [x] Unresolved questions retained.
- [x] First next action visible.

## UX and design
- [x] Burgundy/blush visual identity applied consistently.
- [ ] Responsive desktop/tablet/mobile layouts. *(Desktop and compact landing screenshots verified via headless Edge; full authenticated mobile sweep pending live browser access.)*
- [x] Loading states.
- [x] Empty states.
- [x] Error and retry states.
- [x] Save indicator.
- [x] Keyboard navigation.
- [x] Visible focus styles.
- [ ] WCAG AA contrast checked. *(Color token palette checked; automated contrast audit not run.)*
- [x] Reduced motion respected.
- [x] No dead buttons or fake interactions.
- [x] No placeholder text presented as working functionality.

## AI quality
- [x] Provider calls happen only on backend.
- [x] Structured outputs validated.
- [x] At most one repair attempt for malformed output.
- [x] Timeouts and provider failures handled.
- [x] User input preserved on failure.
- [x] Prompt injection treated as untrusted input. *(`<user_data>` framing in system/task prompts.)*
- [x] Model does not expose hidden chain-of-thought.
- [x] Usage/cost metadata logged where available. *(Stored in `workflow_runs`.)*
- [x] AI suggestions never silently become user decisions.

## Demo readiness
- [x] Fresh database setup tested.
- [x] Demo user/project available without real personal data. *(`[Sample] Campus Textbook Exchange` via `app.seed` and first demo login.)*
- [x] Full workflow completed in one sitting. *(Verified via `test_full_workflow_e2e.py` AND live HTTP Vite proxy E2E test.)*
- [x] Saved project reopened successfully.
- [ ] Mobile layout checked. *(Landing verified; authenticated mobile drawer pending interactive browser check.)*
- [ ] No console errors in demo path. *(Interactive Chrome DevTools unavailable — Chrome not installed locally.)*
- [x] No backend tracebacks in normal UI.
- [ ] 3–5 minute demo rehearsed. *(Ready for presenter rehearsal after deployment.)*
