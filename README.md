# Dispatch

A workflow automation project for small businesses, designed and built by
[Mekolle Ashley](https://portfolio-zeta-nine-4lg1fq4hy0.vercel.app/).

You choose a task, fill in a short form, review the plan, and approve it.
Nothing runs until you approve, and the backend enforces that, not just the
interface.

## What works today

- Sign up, sign in, workspaces, rotating refresh tokens
- Create, review and approve an automation, then run it, with every run recorded
- **Gmail** (real): connect an account with Google OAuth, send one email, or send
  a personalised email to everyone in an uploaded CSV or Excel file, with a
  result for each recipient
- Run history, dashboard and analytics built from stored executions

## What is simulated or not built

- **Google Calendar and Notion** runs are simulated (the result says so). No real
  API calls are made. The app no longer offers these tasks, but their code is
  still here and old runs stay in History.
- **Plain-English input** is not built yet. Today you pick an action and fill a
  form. There is no AI model in the project.
- Multi-step plans, retries, cancellation and a background worker are not built.
  Each automation is one step and runs inside the request.
- No other integrations exist (Slack, HubSpot and so on are not built).

## Repository layout

```
dispatch/
├── frontend/   Next.js 15, React 19, TypeScript, Tailwind v4
├── backend/    FastAPI, SQLAlchemy 2 (async), Pydantic v2, Alembic
├── docs/       Architecture and decision records
├── worker/     Placeholder, not implemented
├── shared/     Placeholder
└── .github/    CI: ruff, pytest, eslint, next build
```

## Run it locally

Prerequisites: Node 22+, Python 3.13+, Docker.

```bash
docker compose up -d postgres redis

cd backend
python -m venv .venv && source .venv/bin/activate   # .venv\Scripts\activate on Windows
pip install -e . --group dev
cp .env.example .env
alembic upgrade head
uvicorn app.main:create_app --factory --reload      # http://localhost:8000/docs

cd ../frontend
npm install
echo "BACKEND_URL=http://127.0.0.1:8000" > .env.local
npm run dev                                         # http://localhost:3000
```

Gmail sending needs a Google Cloud OAuth client. Set
`DISPATCH_GOOGLE_OAUTH_CLIENT_ID`, `DISPATCH_GOOGLE_OAUTH_CLIENT_SECRET` and
`DISPATCH_GOOGLE_OAUTH_REDIRECT_URI` in `backend/.env` (see `.env.example`).
Without them everything else still works, and Gmail actions fail with a clear
"not connected" message. The `/demo` page needs no backend at all.

## Checks

| Task   | Backend (`backend/`)                          | Frontend (`frontend/`)       |
| ------ | --------------------------------------------- | ---------------------------- |
| Tests  | `pytest` (Google APIs are mocked)             | none yet                     |
| Lint   | `ruff check .` and `ruff format --check .`    | `npm run lint`               |
| Build  | `alembic upgrade head`                        | `npm run build` (type check) |

## Documentation

- [Architecture and decision records](docs/architecture.md)
- API reference: interactive OpenAPI docs at `/docs` when the backend runs
