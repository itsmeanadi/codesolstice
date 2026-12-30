# Brainstorm

**Think independently. Question deeply. Turn ideas into action.**

Brainstorm is a user-led AI thinking partner built for **CodeSolstice** (Team Merge-Conflicts, Institute of Engineering & Technology, DAVV). Instead of immediately handing out a single answer, it guides you from a rough idea to a reasoned, user-owned execution plan through five stages:

**Understand → Explore → Challenge → Decide → Execute**

## Live Prototype

- **Web App (Vercel):** https://brainstorm-codesolstice.vercel.app
- **Backend API (Render + PostgreSQL 18):** https://brainstorm-api-sa6c.onrender.com (`/health`, `/ready`)
- **Demo access:** Click **Enter demo workspace** on the landing page (no password required; pre-loaded with `[Sample] Campus Textbook Exchange` plus full ability to create new sessions).
- **Note:** Render's free web service spins down after inactivity (~30–50s cold start on the first request).

---

## Screenshots

| Desktop Landing & Entry | Compact / Mobile View |
|---|---|
| ![Brainstorm desktop landing page](docs/screenshots/landing-desktop.png) | ![Brainstorm compact landing page](docs/screenshots/landing-mobile.png) |

---

## What Works Today

- **Authentication & Demo Access:** Email/password registration and login (Argon2id password hashing, signed `HttpOnly` `SameSite=Lax` cookie sessions, double-submit CSRF protection) plus a one-click **Enter demo workspace** mode (gated by `DEMO_MODE=true`) pre-loaded with a realistic `[Sample] Campus Textbook Exchange` project.
- **Projects Workspace:** Create, search, list, archive/restore, rename (with save indicator), and delete projects. The original prompt is always preserved verbatim.
- **1. Understand (Context Discovery):** Asks one adaptive question at a time with "Why this matters", supports **Answer / Not sure yet / Skip**, preserves the discovery log, generates an editable structured context summary, and requires explicit confirmation before advancing.
- **2. Explore:** Generates 3–4 materially different approaches with rationale, benefits, trade-offs, prerequisites, and open questions. Supports shortlisting, setting aside, and inline editing (edited/shortlisted options survive regeneration).
- **3. Challenge:** Surfaces key assumptions with practical validation tests, evidence gaps, risks with mitigations, credible counterarguments, and disconfirming questions. Users persist assumption review statuses (`Review` / `Needs test` / `Accepted` / `Rejected`).
- **4. Decide:** Lets users choose up to 3 options and define qualitative criteria (no artificial numeric scores), compares strengths/weaknesses/trade-offs alongside qualitative Best/Base/Worst scenarios, and requires **explicit user confirmation** to record a decision (keeping history).
- **5. Execute:** Requires a confirmed decision first, then generates a concrete **First next action**, milestones, tasks with dependencies, and unresolved questions without inventing due dates. Users can update task statuses, add tasks, and delete tasks.
- **Thinking Map & Markdown Export:** Visual 5-node journey showing progress across all stages, live Markdown preview, **Copy Markdown**, and client-side **Download `.md`** (zero extra dependencies).
- **AI Provider Abstraction:** Server-side `OpenAIProvider` when `OPENAI_API_KEY` is configured, or clearly labelled deterministic **Local demo AI** when `DEMO_MODE=true` and no API key is set. Structured JSON outputs are validated with Pydantic (at most 1 repair retry).

---

## Architecture

Modular monolith aligned with [`brainstorm_build_kit/03_SYSTEM_ARCHITECTURE.md`](brainstorm_build_kit/03_SYSTEM_ARCHITECTURE.md):

```text
codesoltice/
├── backend/                # FastAPI, SQLAlchemy 2.x, Alembic, Pydantic v2
│   ├── Dockerfile          # Production container (runs Alembic migrations + Uvicorn)
│   └── app/
│       ├── api/routes/     # health, auth, projects, workflow (all 5 stages + report)
│       ├── core/           # config validation, Argon2id/cookie/CSRF, rate limit, logs
│       ├── db/             # portable SQLite/PostgreSQL types & Alembic migration 0001
│       ├── models/         # users, projects, workflow_runs, options, decisions, execution_items, project_events
│       ├── schemas/        # strict Pydantic request/response & AI output schemas
│       ├── services/       # projects, workflow, workflow_stages, report, ai/
│       └── seed.py         # Idempotent [Sample] Campus Textbook Exchange seeder
├── frontend/               # React 19, TypeScript, Vite, Tailwind CSS v4
│   ├── vercel.json         # Same-origin API rewrites to deployed Render backend
│   └── src/
│       ├── app/providers/  # AuthProvider
│       ├── components/     # AppShell, StageStepper, ui/ primitives
│       └── features/       # landing, projects, understand, explore, challenge, decide, execute, report, help, settings
├── docs/screenshots/       # README visuals
├── render.yaml             # Render Blueprint (API + managed PostgreSQL)
└── brainstorm_build_kit/   # Complete product, UX, architecture, and build specs
```

---

## Local Setup

### Prerequisites
- **Python 3.11+** (tested on 3.12)
- **Node.js 20+** and `npm`

### 1. Backend (SQLite local dev + optional OpenAI)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -e ".[dev]"
Copy-Item .env.example .env
alembic upgrade head
python -m app.seed
uvicorn app.main:app --reload --port 8000
```

- Runs in **clearly labelled deterministic demo AI mode** automatically when `DEMO_MODE=true` and `OPENAI_API_KEY` is blank.
- To enable **live OpenAI**, set `OPENAI_API_KEY=...` (and optionally `OPENAI_MODEL=gpt-4o-mini`) inside `backend/.env` and restart Uvicorn. Keys never touch the frontend.

### 2. Frontend

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

Open `http://localhost:5173`. Leave `VITE_API_BASE_URL` blank locally so Vite proxies `/api`, `/health`, and `/ready` to `http://127.0.0.1:8000` (keeping `HttpOnly` cookies and CSRF tokens same-origin).

### 3. Judge / Demo Access

1. Open the app and click **Enter demo workspace** (shown when `DEMO_MODE=true`).
2. Explore the pre-seeded **`[Sample] Campus Textbook Exchange`** project across all 5 stages and open **Thinking Map** to inspect the connected journey and Markdown report.
3. Return to **Projects**, click **Start thinking**, and walk a new idea through `Understand → Explore → Challenge → Decide → Execute`.

---

## Deploying to Render + Vercel

### Step 1: Backend + PostgreSQL (Render)
1. Push this repository to GitHub (`origin`: `https://github.com/itsmeanadi/codesolstice.git`).
2. In Render, choose **New → Blueprint** and select this repository. It reads [`render.yaml`](render.yaml) to provision:
   - `brainstorm-db` (managed PostgreSQL)
   - `brainstorm-api` (Docker service running `alembic upgrade head` then `uvicorn`)
3. Set `CORS_ORIGINS` to your Vercel URL (e.g., `https://brainstorm-codesolstice.vercel.app`) and optionally set `OPENAI_API_KEY` for live AI.
   - Note: `render.yaml` sets `DEMO_MODE=true` and `ALLOW_PUBLIC_DEMO=true` so judges can use one-click demo access on the public hackathon URL. Disable both for private/production deployments.

### Step 2: Frontend (Vercel)
1. Replace `REPLACE-WITH-YOUR-RENDER-URL.onrender.com` inside [`frontend/vercel.json`](frontend/vercel.json) with your deployed Render backend hostname, commit, and push.
   - Rewriting `/api/*`, `/health`, and `/ready` through Vercel keeps cookies and double-submit CSRF tokens **first-party and same-origin** over HTTPS (no third-party cookie issues on Safari or mobile).
2. Import the repository in Vercel with **Root Directory** set to `frontend`, Framework **Vite**, and leave `VITE_API_BASE_URL` empty.
3. Deploy and verify `https://<your-vercel-app>/health` and `/ready` return `ok`.

---

## Verification Commands

```powershell
# Backend
cd backend
.\.venv\Scripts\ruff.exe check app
.\.venv\Scripts\mypy.exe app
$env:APP_ENV="test"; $env:SESSION_SECRET="test-secret-with-at-least-32-characters"
.\.venv\Scripts\pytest.exe -v

# Frontend
cd frontend
npm run lint
npm run typecheck
npm run test
npm run build
```

---

## Known Limitations (Honest Status)

- Live OpenAI integration is implemented (`OpenAIProvider`) with Pydantic schema validation and single repair retry, **not yet run against a live API key** (`OPENAI_API_KEY` is currently blank on Render, so the public demo runs in clearly labelled deterministic demo AI mode).
- `ExecutePanel` supports adding tasks, deleting tasks, and updating task status; inline editing of existing task titles/due dates is API-ready but not yet wired in the UI.
- Perplexity web research integration and collaborative sharing were intentionally deferred for hackathon scope.
- Render's free PostgreSQL 18 database expires after 30 days, and the free web service sleeps after inactivity.
- Vercel GitHub App access is currently restricted for `itsmeanadi/codesolstice`, so Vercel was deployed via CLI; grant repo access in GitHub App settings (`installationId: 86024178`) if you want automatic Git-push redeploys.
