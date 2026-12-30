# 08 — Testing & Quality Strategy

## 1. Testing pyramid
- Unit tests: domain rules, validators, stage transitions, prompt assembly.
- Integration tests: API + database + ownership + persistence.
- Provider contract tests: mocked LLM responses, malformed outputs, timeout and quota errors.
- End-to-end tests: full user journey through all five stages.
- Manual review: critical thinking quality, accessibility, mobile and demo reliability.

## 2. Backend test cases
### Projects and authorization
- User A cannot read/update/delete User B's project.
- Unknown project IDs return safe 404 responses.
- Deleting a project removes dependent rows.
- Invalid status transitions are rejected or handled explicitly.
- User edits survive later AI regeneration.

### Workflow
- Understand asks only for missing context.
- Skip is accepted.
- Context output schema validates.
- Explore returns distinct options or a clarification when context is insufficient.
- Challenge labels evidence gaps rather than inventing sources.
- Decide requires explicit confirmation.
- Execute does not invent dates, owners or budgets.

### AI provider
- Provider timeout preserves the user's input.
- Rate-limit/quota errors are mapped to safe client errors.
- Malformed JSON is rejected.
- One repair attempt maximum.
- Provider secrets never appear in logs or responses.
- Token and request size limits are enforced.

## 3. Frontend test cases
- Navigation works on desktop and mobile.
- Stage progress reflects saved server state.
- Refresh restores project state.
- Forms show inline validation.
- Empty/loading/error states are understandable.
- Skip and Back preserve answers.
- User can edit generated context and options.
- Decision confirmation requires an explicit action.
- Keyboard-only navigation works.
- Focus is visible and dialog focus is managed.

## 4. End-to-end acceptance scenario
Given a new user:
1. They create a project with a rough idea.
2. Brainstorm asks one useful context question.
3. They answer and skip one question.
4. Brainstorm summarizes context.
5. User edits and confirms the summary.
6. Brainstorm produces multiple distinct directions.
7. User selects one direction.
8. Brainstorm challenges assumptions and shows risks.
9. User compares options using chosen criteria.
10. User confirms a decision.
11. Brainstorm generates milestones and tasks.
12. User edits a task and marks it in progress.
13. User refreshes and reopens the project.
14. The project, decision and execution plan remain intact.

## 5. Definition of done
A task is done only when:
- implementation is complete;
- relevant tests pass;
- error and loading states exist;
- authorization and validation are covered where applicable;
- UI is responsive and accessible;
- docs are updated;
- the feature has been manually exercised;
- no fake data or placeholder interaction is presented as production functionality.

## 6. Suggested tooling
Choose compatible current versions at implementation time:
- Frontend: Vitest + React Testing Library; Playwright for E2E.
- Backend: Pytest + HTTPX test client.
- Static checks: Ruff, mypy or Pyright, ESLint, TypeScript, Prettier.
- CI: GitHub Actions.
Do not install every tool if the repository already has an equivalent working setup.
