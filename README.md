# Brainstorm

**Think independently. Question deeply. Turn ideas into action.**

Brainstorm is a user-led AI thinking partner that helps users move from an incomplete thought to a reasoned, user-owned action plan through five stages: **Understand → Explore → Challenge → Decide → Execute**.

Built for CodeSolstice (Team Merge-Conflicts, IET DAVV). Product and engineering specifications live in [`brainstorm_build_kit/`](./brainstorm_build_kit/).

## Architecture

Modular monolith:
- **Frontend (`frontend/`):** React, TypeScript, Vite, Tailwind CSS
- **Backend (`backend/`):** Python, FastAPI, Pydantic v2, SQLAlchemy 2.x, Alembic
- **Database:** SQLite for local development and tests; PostgreSQL for production (portable SQLAlchemy column types and Alembic migrations)
- **AI Integration:** Server-side provider abstraction (OpenAI by default, Perplexity optional/disabled by default, clearly labelled deterministic demo mode when `DEMO_MODE=true` and no API key is configured)

## Local Setup (Batch 1 — Foundation)

### Backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -e ".[dev]"
Copy-Item .env.example .env
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

Operational endpoints:
- `GET /health` — liveness probe
- `GET /ready` — readiness probe with database connectivity check

### Frontend

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

The frontend runs on `http://localhost:5173` and connects to the backend via `VITE_API_BASE_URL` (default `http://localhost:8000`).

## Verification Commands

```powershell
# Backend
cd backend
.\.venv\Scripts\pytest
.\.venv\Scripts\ruff check app
.\.venv\Scripts\mypy app

# Frontend
cd frontend
npm run lint
npm run typecheck
npm run test
npm run build
```

## Status

Currently completing **Batch 1 (Foundation)**. See [`brainstorm_build_kit/07_MASTER_CHECKLIST.md`](./brainstorm_build_kit/07_MASTER_CHECKLIST.md) for verified progress.
# codesolstice
