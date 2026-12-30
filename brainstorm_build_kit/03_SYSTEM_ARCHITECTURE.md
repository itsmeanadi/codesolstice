# 03 — System Architecture

## 1. Architecture overview
Use a modular monolith for the MVP: one React frontend, one FastAPI backend and one PostgreSQL database. Keep domain modules separated internally so the system can evolve without premature microservices.

```mermaid
flowchart LR
    U[User] --> FE[React + TypeScript + Tailwind]
    FE --> API[FastAPI REST API]
    API --> AUTH[Auth and Authorization]
    API --> CORE[Thinking Workflow Service]
    CORE --> DB[(PostgreSQL)]
    CORE --> ORCH[AI Orchestrator]
    ORCH --> LLM[OpenAI API]
    ORCH -. optional research .-> SEARCH[Perplexity API]
    API --> OBS[Structured Logs and Metrics]
```

## 2. Frontend responsibilities
- Routing and page composition.
- Form state and client-side validation.
- API calls through a typed client.
- Display workflow stages and structured AI outputs.
- Optimistic UI only for safe edits; reconcile with server response.
- Never store provider secrets or make direct LLM calls from the browser.
- Do not put authorization decisions solely in the frontend.

Suggested structure:
```text
frontend/
  src/
    app/
      routes/
      providers/
    components/
      ui/
      layout/
      workflow/
    features/
      auth/
      projects/
      understand/
      explore/
      challenge/
      decide/
      execute/
    lib/
      api/
      validation/
      utils/
    styles/
    types/
```

## 3. Backend responsibilities
- Authentication and ownership checks.
- Project and workflow persistence.
- Stage transition validation.
- AI orchestration and structured output validation.
- Provider abstraction, timeouts, retries and rate limits.
- Audit-friendly event history.
- Report assembly.
- Input validation, safe error handling and logging.

Suggested structure:
```text
backend/
  app/
    main.py
    api/
      routes/
      deps/
    core/
      config.py
      security.py
      logging.py
    db/
      session.py
      base.py
      migrations/
    models/
    schemas/
    services/
      projects.py
      workflow.py
      ai/
        base.py
        openai_provider.py
        prompts/
        orchestration.py
      report.py
    tests/
```

## 4. Core domain workflow
Project status progression:
`understand → explore → challenge → decide → execute → completed`

A user may revisit earlier stages. Do not enforce a rigid one-way wizard. When context or options change, mark downstream outputs as potentially stale and ask the user whether to regenerate them.

### Understand
Input: initial problem/idea/decision.
Output: structured context:
- objective
- current knowledge
- constraints
- prior attempts
- success criteria
- unknowns
- clarification answers

### Explore
Input: confirmed context.
Output: 3–5 distinct directions:
- title
- approach
- rationale
- benefits
- trade-offs
- prerequisites
- unanswered questions

### Challenge
Input: selected direction or set of options.
Output:
- assumptions
- evidence available
- evidence gaps
- risks
- counterarguments
- disconfirming questions
- mitigations

### Decide
Input: alternatives, criteria and user preferences.
Output:
- comparison
- trade-offs
- qualitative best/base/worst scenarios
- recommendation with reasoning and uncertainty
- user decision (must be explicitly confirmed)

### Execute
Input: user-confirmed decision.
Output:
- milestones
- tasks
- dependencies
- optional dates
- unresolved questions
- first next action

## 5. AI orchestration
Use a single orchestrator with stage-specific prompt templates and typed schemas. Avoid an autonomous agent loop in the MVP.

Request path:
1. Authenticate user and verify project ownership.
2. Validate stage and payload.
3. Load only relevant project context.
4. Build a bounded prompt with explicit stage instructions.
5. Call configured model provider with timeout and token budget.
6. Parse structured response.
7. Validate against Pydantic schema.
8. If invalid, perform at most one constrained repair attempt.
9. Persist result and usage metadata.
10. Return normalized response.

Provider interface should support:
- `generate_structured(stage, context, input)`.
- timeout and cancellation.
- model and token configuration.
- normalized provider errors.
- usage/cost metadata when available.

Do not silently fall back to another provider if that changes privacy, cost or data handling. Make provider choice explicit in server configuration.

## 6. Research integration
Perplexity is optional, not required for the core workflow. If enabled:
- call it only for an explicit research request or a stage that needs current external evidence;
- store source title, URL, publisher/domain and retrieval timestamp;
- distinguish source-backed claims from model-generated analysis;
- show links to the user;
- do not claim that a source proves more than it says;
- handle unavailable/low-quality sources honestly.

## 7. Persistence and consistency
- PostgreSQL is the source of truth.
- Use SQLAlchemy 2.x and Alembic migrations.
- Store structured stage results as validated JSONB where useful, while keeping core entities relational.
- Use transactions for decision confirmation and stage-result persistence.
- Keep a version/history record for major AI-generated outputs and user decisions.
- Do not overwrite a user's edited content with a later AI regeneration.
- Use timestamps in UTC and render local time in the UI.

## 8. Security architecture
- Secrets only in backend environment variables / secret manager.
- HTTPS in deployed environments.
- Password hashing with Argon2id or use a trusted OAuth provider; never store plaintext passwords.
- Secure, HttpOnly, SameSite cookies if using cookie sessions; protect state-changing requests against CSRF.
- Validate origins and CORS narrowly.
- Enforce project ownership on every read/write endpoint.
- Rate-limit authentication and AI endpoints.
- Limit input size and uploaded file types if uploads are later added.
- Sanitize rendered user content; do not render arbitrary HTML.
- Do not log raw secrets or unnecessary sensitive conversation content.
- Provide project deletion and account data deletion path.
- Treat user content and retrieved web pages as untrusted data, not system instructions.

## 9. Deployment
- Frontend: Vercel.
- Backend: Render using a production ASGI server.
- Database: managed PostgreSQL.
- Run Alembic migrations as a controlled deploy/release step.
- Separate development, preview and production environment variables.
- Configure health endpoint, structured logs, error monitoring and backups.
- Add security headers and a restrictive Content Security Policy.
- Configure allowed frontend origins explicitly.

## 10. Operational endpoints
- `GET /health` — liveness.
- `GET /ready` — readiness including database connectivity (do not expose secrets).
- `GET /api/v1/me` — authenticated user profile.
- All API routes versioned under `/api/v1`.
