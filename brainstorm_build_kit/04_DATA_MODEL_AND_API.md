# 04 — Data Model & API Contract

## 1. Data model (MVP)

### users
- `id` UUID primary key
- `email` unique, normalized
- `password_hash` nullable if OAuth-only
- `display_name`
- `created_at`, `updated_at`

### projects
- `id` UUID primary key
- `user_id` UUID FK → users
- `title`
- `original_prompt` — user's original input, preserved
- `objective` nullable
- `status` enum: understand, explore, challenge, decide, execute, completed, archived
- `context_json` JSONB — normalized context, user editable
- `created_at`, `updated_at`

### workflow_runs
- `id` UUID primary key
- `project_id` UUID FK → projects
- `stage` enum
- `input_json` JSONB
- `output_json` JSONB
- `model_provider`, `model_name` nullable
- `status` enum: pending, succeeded, failed
- `error_code` nullable
- `created_at`

### options
- `id` UUID primary key
- `project_id` UUID FK → projects
- `title`, `description`, `rationale`
- `benefits_json`, `tradeoffs_json`, `prerequisites_json`
- `is_selected` boolean
- `created_at`, `updated_at`

### decisions
- `id` UUID primary key
- `project_id` UUID FK → projects
- `selected_option_id` nullable FK → options
- `decision_text`
- `rationale`
- `criteria_json`
- `scenario_analysis_json`
- `confirmed_by_user` boolean
- `confirmed_at` nullable
- `created_at`

### execution_items
- `id` UUID primary key
- `project_id` UUID FK → projects
- `parent_id` nullable self-FK for subtasks
- `item_type` enum: milestone, task, open_question
- `title`, `description`
- `status` enum: todo, in_progress, done, blocked
- `position` integer
- `due_date` nullable
- `created_at`, `updated_at`

### project_events
- `id` UUID primary key
- `project_id` UUID FK → projects
- `event_type`
- `payload_json` JSONB
- `created_at`

## 2. Relationship rules
- One user owns many projects.
- One project has many workflow runs, options, decisions, execution items and events.
- A project can have multiple historical decisions, but only one current confirmed decision should be treated as active.
- Deleting a project cascades to its dependent records.
- Every query must scope through the authenticated user's ownership.

## 3. API conventions
- Base path: `/api/v1`
- JSON request/response.
- UUID identifiers.
- ISO-8601 timestamps.
- Pydantic validation.
- Consistent error shape:
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The request could not be processed.",
    "request_id": "..."
  }
}
```
Never expose stack traces, SQL, provider secrets or raw internal exceptions to clients.

## 4. Endpoint plan

### Auth
- `POST /auth/register`
- `POST /auth/login`
- `POST /auth/logout`
- `GET /me`

If using OAuth/demo auth instead, document the chosen approach and remove unused endpoints.

### Projects
- `GET /projects`
- `POST /projects`
- `GET /projects/{project_id}`
- `PATCH /projects/{project_id}`
- `DELETE /projects/{project_id}`

### Workflow
- `POST /projects/{project_id}/understand/questions`
- `POST /projects/{project_id}/understand/answers`
- `PUT /projects/{project_id}/context`
- `POST /projects/{project_id}/explore`
- `POST /projects/{project_id}/challenge`
- `POST /projects/{project_id}/decide/compare`
- `POST /projects/{project_id}/decide/confirm`
- `POST /projects/{project_id}/execute/generate`

### Stage history and output
- `GET /projects/{project_id}/runs`
- `GET /projects/{project_id}/runs/{run_id}`
- `GET /projects/{project_id}/report`
- `POST /projects/{project_id}/report/export` (only if server-side export is implemented)

### Execution items
- `PATCH /projects/{project_id}/execution-items/{item_id}`
- `POST /projects/{project_id}/execution-items`
- `DELETE /projects/{project_id}/execution-items/{item_id}`

## 5. Example structured output contracts

### Context summary
```json
{
  "objective": "string",
  "current_knowledge": ["string"],
  "constraints": ["string"],
  "prior_attempts": ["string"],
  "success_criteria": ["string"],
  "unknowns": ["string"],
  "summary_for_user_confirmation": "string"
}
```

### Exploration options
```json
{
  "options": [
    {
      "title": "string",
      "approach": "string",
      "rationale": "string",
      "benefits": ["string"],
      "tradeoffs": ["string"],
      "prerequisites": ["string"],
      "open_questions": ["string"]
    }
  ]
}
```
Require 3–5 distinct options. If the context cannot support three useful options, explain why and ask for more context instead of padding.

### Critical review
```json
{
  "assumptions": [{"statement": "string", "importance": "low|medium|high", "test": "string"}],
  "evidence_gaps": ["string"],
  "risks": [{"description": "string", "likelihood": "low|medium|high", "impact": "low|medium|high", "mitigation": "string"}],
  "counterarguments": ["string"],
  "questions_to_resolve": ["string"]
}
```

### Decision comparison
```json
{
  "criteria": [{"name": "string", "weight": "user-defined-or-unweighted"}],
  "comparisons": [{"option_id": "uuid", "strengths": ["string"], "weaknesses": ["string"], "tradeoffs": ["string"]}],
  "scenarios": {
    "best_case": "string",
    "base_case": "string",
    "worst_case": "string"
  },
  "recommendation": "string",
  "uncertainties": ["string"]
}
```

### Execution plan
```json
{
  "milestones": [
    {
      "title": "string",
      "outcome": "string",
      "tasks": [{"title": "string", "description": "string", "depends_on": ["string"]}]
    }
  ],
  "unresolved_questions": ["string"],
  "first_next_action": "string"
}
```

## 6. API implementation notes
- Validate that all referenced option IDs belong to the current project.
- Treat all client-supplied IDs and stage names as untrusted.
- Enforce payload and output size limits.
- Use idempotency keys for expensive AI generation requests if practical.
- Persist a failed workflow run with a safe error code for debugging.
- Do not return raw chain-of-thought or hidden reasoning. Return concise rationale, evidence, assumptions and conclusions.
