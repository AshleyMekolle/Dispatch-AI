# Dispatch — Architecture

> Living document. Each milestone extends it; decision records live at the
> bottom so the "why" is never lost.

## System overview

```mermaid
flowchart LR
    subgraph Client
        FE[Next.js 15 frontend]
    end

    subgraph API["FastAPI (backend/)"]
        R[Routers] --> S[Services] --> REPO[Repositories]
        AI[AI plan adapter]
        S --> AI
    end

    subgraph Async["Worker (Milestone 5)"]
        W[ARQ worker] --> INT[Integration adapters<br/>Drive · Gmail · Slack]
    end

    FE -->|REST /api/v1| R
    REPO --> PG[(PostgreSQL)]
    S --> RD[(Redis)]
    W --> PG
    RD <--> W
```

> **Status.** This diagram is the target design. Built today: the Next.js
> frontend, the FastAPI routers, services and repositories, PostgreSQL, and a
> Gmail integration behind the executor interface. Not built: the ARQ worker,
> the AI plan adapter, and the Drive and Slack adapters. Runs execute inside the
> HTTP request, and Redis is provisioned but not used yet.

**The workflow engine is the product.** The planned AI layer's only job would be
to turn a natural-language request into a strictly-validated JSON plan.
Everything that makes Dispatch trustworthy (approval gates, step lifecycle,
audit logging) is deterministic engineering, not model behavior.

## Layering rules (enforced by convention, checked in review)

```
routers  →  services  →  repositories  →  models
   ↘          ↓
    schemas  core (config, logging)
```

* **Routers** translate HTTP ⇄ domain. No business logic.
* **Services** own business rules and transactions. One responsibility each.
* **Repositories** own persistence. No SQL outside this layer.
* **Core** is imported by everyone and imports from no one above it.

## Execution lifecycle (target design)

```
Workflow (draft) → validate plan → approve → queue → execute steps → complete
```

Step states: `PENDING → RUNNING → SUCCESS | FAILED | SKIPPED | CANCELLED`.
Every transition is persisted (append-only) — the history page is a read
model over that log.

---

## Decision records

### ADR-001 — Monorepo with `frontend/` and `backend/` as siblings
One product, two runtimes. A monorepo keeps API contract changes, docs, and
CI in one reviewable place; separate top-level folders keep toolchains
(npm vs pip) fully isolated. Shared, generated artifacts (e.g. OpenAPI types)
will live in `shared/`.

### ADR-002 — FastAPI app factory (`create_app()`)
A module-level `app = FastAPI()` accumulates import-time side effects and
makes per-test configuration impossible. The factory gives tests a fresh,
isolated app with injected `Settings`, and later lets the worker reuse wiring
without importing server concerns.

### ADR-003 — pydantic-settings for configuration
All configuration is declared, typed, and validated in one module
(`app/core/config.py`). Misconfiguration fails at boot — most valuably, the
app refuses to start in production with the development signing secret.

### ADR-004 — structlog for logging
Execution history must be *searchable* (`execution_id=…`), which requires
key/value logs, not formatted strings. Request IDs are bound via contextvars
once per request and appear on every log line automatically.

### ADR-005 — ARQ for background jobs (decided; implemented in M5)
Celery is the incumbent but is sync-first and heavyweight for this scale.
ARQ is Redis-native and asyncio-native, matching the async SQLAlchemy stack,
with retries, scheduling, and cancellation built in. Tradeoff: smaller
ecosystem — acceptable for a single well-understood queue, and the engine
depends on a thin queue interface so swapping brokers is contained.

### ADR-006 — One organization per user, shaped for many
Every user belongs to exactly one organization today (`memberships` has a
unique constraint on `user_id`). The table is a normal join table, so
supporting several organizations per user means dropping that one constraint
and adding an organization switcher. Until multi-org is a real need, the
constraint keeps tenant resolution a single lookup.

### ADR-007 — Plans live on immutable workflow versions
A workflow's plan is stored on a `WorkflowVersion` row, not as a mutable column
on `Workflow`. Versions have no `updated_at`, approving one sets its status
exactly once (approving twice returns 409), and `executions` reference the
version with `ON DELETE RESTRICT`. The consequence: what a user approved is
exactly what ran, and a version that has been run can never be changed or
deleted. `plan_hash` (SHA-256 of the plan JSON) records what was approved.

### ADR-008 — OAuth credentials encrypted at the column level
Access and refresh tokens are stored through an `EncryptedString` column type
backed by Fernet (`MultiFernet`). Encryption uses the first configured key and
decryption tries each key, so rotating means prepending a new key and
redeploying. Only the integration layer sees plaintext; API response schemas
have no token fields, and production start-up refuses the published
development key.
