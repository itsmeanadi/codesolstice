# 09 — Skills & Team Workflow

## 1. Skills needed
### Frontend
- React fundamentals and component composition.
- TypeScript types and API contracts.
- Tailwind CSS and responsive design.
- Forms, validation and accessible interactions.
- State management and async API handling.
- Basic testing with React Testing Library / Playwright.

### Backend
- Python fundamentals and type hints.
- FastAPI routing, dependency injection and Pydantic.
- SQLAlchemy 2.x relationships and transactions.
- PostgreSQL schema design and indexing basics.
- Alembic migrations.
- Authentication, authorization and API security.
- Pytest and API integration testing.

### AI integration
- LLM API request/response handling.
- Prompt design by workflow stage.
- Structured output / JSON schema validation.
- Token budgeting, timeouts, retries and rate limits.
- Hallucination and prompt-injection mitigation.
- Evaluation of response usefulness and diversity.
- Source attribution if research is enabled.

### Product and design
- User journey mapping.
- Information architecture.
- UI hierarchy and design tokens.
- UX writing.
- Accessibility basics.
- Prototype testing and feedback collection.

### DevOps
- Git branches and pull requests.
- Environment variables and secret management.
- Vercel frontend deployment.
- Render/container backend deployment.
- Managed PostgreSQL, migrations and backups.
- Logs, health checks and monitoring.

## 2. Suggested team ownership (based on the proposal)
### Palak Jain — Team Lead, Frontend & Backend
- Own app shell and frontend integration.
- Coordinate API/UI contracts.
- Contribute to backend and integration.
- Review overall user experience and release readiness.

### Anadi Sharma — Backend & AI Integration
- Own AI provider abstraction and orchestration.
- Implement stage prompts and structured output validation.
- Implement backend workflow services and guardrails.
- Review API security and request orchestration.

### Arnav Katiyar — Research & Presentation
- Own problem framing and reference collection.
- Review target-user assumptions and product claims.
- Prepare presentation and demo narrative.
- Test whether the product actually encourages independent thinking.

Ownership is a proposal, not a constraint. Reassign based on availability and demonstrated skills.

## 3. Collaboration rules
- Agree on API contracts before parallel frontend/backend work.
- Keep `main` deployable.
- Use feature branches and small pull requests.
- Every PR must include purpose, screenshots or API examples, tests and known limitations.
- Do not commit `.env`, credentials, real user data or generated secrets.
- Avoid editing another teammate's active files without coordination.
- One owner per feature; reviewers can contribute but ownership stays clear.
- Use issues/checklist items to prevent duplicate work.
- Never claim a task is complete without running it.

## 4. Suggested branch names
- `feat/project-dashboard`
- `feat/context-discovery`
- `feat/exploration-engine`
- `feat/critical-review`
- `feat/decision-support`
- `feat/execution-planner`
- `fix/auth-ownership-check`
- `chore/ci-and-quality`

## 5. Learning priorities
If the team is new to parts of the stack, learn only what is needed for the next vertical slice:
1. React + TypeScript + Tailwind basics.
2. FastAPI + Pydantic request/response models.
3. PostgreSQL + SQLAlchemy + Alembic.
4. Secure auth and ownership checks.
5. LLM structured outputs and failure handling.
6. Tests and deployment.

Do not spend the hackathon learning every advanced framework feature before shipping a working flow.
