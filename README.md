# Test Management Platform (TMP)

A web application for managing the whole software testing cycle in one place: organise test cases, run them, record results, track defects and see progress on a dashboard.

> **Status: in development.** Milestones 0 (foundation) and 1 (authentication) are complete: the monorepo, shared package, API with registration, login, token rotation, profile, password change and admin user management, database schema, frontend auth screens and profile page, and CI are in place. Features land milestone by milestone, and sections marked _(planned)_ describe the target. See the [roadmap](docs/00-index-and-roadmap.md).

<!-- TODO after the first CI run: add the CI badge, for example
[![CI](https://github.com/<user>/test-management-platform/actions/workflows/ci.yml/badge.svg)](https://github.com/<user>/test-management-platform/actions) -->

**Live demo:** _[TODO: link after Milestone 8]_ · **API docs:** _[TODO: `/api/docs` on the demo]_ · **Demo video:** _[TODO]_

## Why TMP

Test cases, results and bugs often live in spreadsheets, chat messages and separate trackers. TMP keeps them together and makes one promise:

**Every result is traceable to the exact test case content that was executed, and history is never rewritten.**

## Features (MVP)

- **Projects and roles:** project membership with three roles (Admin, QA, Developer), enforced by the backend.
- **Test suites and cases:** hierarchical suites, ordered test steps, search, filter and sort.
- **Immutable versioning:** editing a test case creates a new version; earlier results keep pointing at what was actually run.
- **Test runs:** select cases, assign testers, record Passed, Failed or Blocked, retest without losing the earlier result.
- **Defect tracking:** defects linked to failed results, a defined status workflow, assignment, comments and full history.
- **Dashboard and run reports:** pass rate, execution coverage, open defects by severity, with documented metric definitions.

Planned for later releases: evidence attachments, CSV export, audit log, notifications and AI-assisted test case generation. See [requirements](docs/01-charter-and-prd.md#1-product-overview-and-scope).

## Tech stack

| Layer      | Technology                                                             |
| ---------- | ---------------------------------------------------------------------- |
| Frontend   | React, TypeScript, Vite, Tailwind CSS, TanStack Query, React Hook Form |
| Backend    | Node.js, Express, TypeScript                                           |
| Database   | PostgreSQL, Prisma                                                     |
| Validation | Zod (shared between frontend and backend)                              |
| Auth       | JWT access token, rotating refresh token, Argon2id                     |
| Testing    | Vitest, Supertest, React Testing Library, Playwright                   |
| DevOps     | Docker, GitHub Actions                                                 |

Full decisions and reasons: [architecture](docs/02-architecture.md#1-decisions-baseline).

## Architecture at a glance

```text
Browser ──HTTPS──> Container (Express: /api/v1 + static React app) ──> PostgreSQL

Backend request flow:
authenticate → project membership → permission check → validation → controller → service → Prisma
```

- **Modular monolith** with modules for auth, users, projects, suites, test cases, runs, results, defects and dashboard.
- **Monorepo** with npm workspaces and a shared package for schemas, enums and permissions.
- **Same-origin deployment:** one container serves the API and the built frontend, so there is no CORS and the refresh cookie works.

Details: [architecture](docs/02-architecture.md) and [database design](docs/03-data-model-and-api.md).

## Key engineering decisions

- Test case content is versioned, and each run case pins the version it executed.
- Results are append-only, enforced in the service layer and by database triggers.
- Defect status changes follow an explicit transition table, with a guard against simultaneous changes.
- Every project query is scoped by project, and non-members receive 404, which prevents cross-project access.
- Authorization is defined once in a shared permission map and verified by a matrix-driven test suite.
- The pass rate is Passed ÷ (Passed + Failed); Blocked is reported separately. See the [metric definitions](docs/01-charter-and-prd.md#34-metrics-definitions).

The full decision log is at the end of [architecture](docs/02-architecture.md#11-decision-log).

## Getting started

The target is under 10 minutes from a clean clone.

**Prerequisites:** Node.js 22 (see `.nvmrc`), Docker, Git.

```bash
git clone https://github.com/<user>/test-management-platform.git
cd test-management-platform
cp .env.example .env            # Windows PowerShell: Copy-Item .env.example .env
```

Open `.env` and set `JWT_ACCESS_SECRET`. Generate a value with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Then:

```bash
npm install
docker compose up -d            # dev database (port 5434) and test database (port 5433)
npm run db:migrate              # apply migrations
npm run dev                     # API on :3000, web app on :5173
```

Open http://localhost:5173. The Connection panel should show the API and the database as **Connected**.

Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` (at least 10 characters) in `.env`, then run `npm run db:seed` to create the first system admin. The seed is idempotent: if the email already exists, that user is promoted to system admin and reactivated, and the password is not changed.

Configuration variables are listed in [architecture](docs/02-architecture.md#103-configuration).

### Demo accounts _(planned)_

| Role      | Email    | Password |
| --------- | -------- | -------- |
| Admin     | _[TODO]_ | _[TODO]_ |
| QA        | _[TODO]_ | _[TODO]_ |
| Developer | _[TODO]_ | _[TODO]_ |

The demo accounts and sample project exist only in demo and development data. Never seed them in a real deployment.

## Testing _(planned)_

```bash
npm run test            # unit and integration tests
npm run test:e2e        # Playwright end-to-end tests
npm run lint
npm run typecheck
```

Integration tests run against a real PostgreSQL database. The test strategy and must-have scenarios are in [architecture](docs/02-architecture.md#8-testing-strategy). CI runs lint, type checks, tests, build and a dependency audit on every push.

## Project structure

```text
test-management-platform/
├── apps/
│   ├── backend/       Express API, Prisma schema and migrations
│   └── frontend/      React application
├── packages/shared/   Zod schemas, enums, permission map
├── e2e/               Playwright tests
├── docs/              Project documentation
└── .github/workflows/ CI and deployment
```

## Documentation

| Document                                                        | What it covers                                               |
| --------------------------------------------------------------- | ------------------------------------------------------------ |
| [Documentation index and roadmap](docs/00-index-and-roadmap.md) | Document index, milestone plan, progress and risks           |
| [Charter and PRD](docs/01-charter-and-prd.md)                   | Product scope, roles, domain rules and requirements          |
| [Architecture](docs/02-architecture.md)                         | Technical decisions, structure, security and deployment      |
| [Data model and API](docs/03-data-model-and-api.md)             | Prisma model, integrity rules, transactions and seeds        |
| [Test plan](docs/04-test-plan.md)                               | Test levels, requirement traceability and critical scenarios |
| [Engineering guide](docs/05-engineering-guide.md)               | Workflow, conventions and definition of done                 |

The API reference is generated from the code and served at `/api/docs`.

## Known limitations

- No password reset or email verification yet (planned for v1.1).
- Rate limiting is in-memory, so it assumes a single running instance.
- Registering with an existing email reveals that the email exists; this is mitigated by rate limiting.
- The hosted demo may sleep when idle and take a short time to wake up, and its data may be reset on a schedule _(confirm after deployment)_.

## Contributing and license

This is a personal portfolio project. Issues and suggestions are welcome.

License: _[TODO: choose one, for example MIT]_
