# Architecture, Decisions and Security

Version 1.0 | 17 December 2026 | Status: Active

Related documents: [01-charter-and-prd.md](01-charter-and-prd.md) · [03-data-model-and-api.md](03-data-model-and-api.md) · [00-index-and-roadmap.md](00-index-and-roadmap.md)

This document defines **how** TMP is built: technology decisions, structure, authentication, API conventions, security, testing and deployment. Product rules live in [01-charter-and-prd.md](01-charter-and-prd.md) and the data model in [03-data-model-and-api.md](03-data-model-and-api.md). The endpoint reference is the generated OpenAPI documentation served at `/api/docs`; it is not duplicated here.

## 1. Decisions baseline

| Item                  | Decision                                                              |
| --------------------- | --------------------------------------------------------------------- |
| Architecture          | Modular monolith, one deployable                                      |
| Repository            | Monorepo using npm workspaces                                         |
| Runtime               | Current Node.js LTS, pinned in `.nvmrc` and `engines`                 |
| Frontend              | React + TypeScript + Vite                                             |
| Routing, server state | React Router, TanStack Query                                          |
| Forms, validation     | React Hook Form with the shared Zod schemas                           |
| Styling               | Tailwind CSS with accessible headless primitives (Radix or shadcn/ui) |
| Backend               | Express 5 + TypeScript                                                |
| Validation            | Zod, defined once in `packages/shared`                                |
| ORM, database         | Prisma, PostgreSQL                                                    |
| Authentication        | JWT access token + opaque rotating refresh token                      |
| Password hashing      | Argon2id (`argon2` package)                                           |
| Logging               | pino and pino-http (structured JSON, request ID)                      |
| API docs              | OpenAPI generated from the Zod schemas, served with Swagger UI        |
| Testing               | Vitest, Supertest, React Testing Library, Playwright                  |
| Code quality          | ESLint (typescript-eslint), Prettier, strict TypeScript               |
| Containers            | Docker (multi-stage build), docker-compose for local services         |
| CI/CD                 | GitHub Actions                                                        |
| Release plan          | MVP v1.0, then v1.1, then v2.0                                        |

Pin exact dependency versions during Milestone 0 and upgrade deliberately. Do not assume the newest version of every package is compatible with the others.

## 2. Repository structure

```text
test-management-platform/
├── apps/
│   ├── backend/
│   │   ├── prisma/            (schema.prisma, migrations/, seed.ts)
│   │   ├── src/
│   │   │   ├── config/        (env.ts validated with Zod)
│   │   │   ├── middleware/    (authenticate, project-context, require-permission,
│   │   │   │                   validate, rate-limit, error-handler, request-id)
│   │   │   ├── modules/       (auth, users, projects, suites, test-cases, runs,
│   │   │   │                   results, defects, dashboard)
│   │   │   ├── lib/           (prisma.ts, errors.ts, tokens.ts, logger.ts)
│   │   │   ├── openapi/       (registry and document builder)
│   │   │   ├── app.ts
│   │   │   └── server.ts
│   │   ├── tests/             (unit/, integration/, helpers/, factories/)
│   │   └── package.json
│   └── frontend/
│       ├── src/               (see section 4)
│       └── package.json
├── packages/
│   └── shared/                (Zod schemas, enums, permission map, types)
├── e2e/                       (Playwright tests, fixtures)
├── docs/                      (requirements, architecture, database-design, roadmap)
├── .github/workflows/         (ci.yml, deploy.yml)
├── Dockerfile                 (one image: API + built SPA)
├── docker-compose.yml         (local Postgres, optional full stack)
├── tsconfig.base.json
├── eslint.config.js, .prettierrc, .nvmrc, .env.example, .gitignore
└── package.json               (workspaces: apps/*, packages/*)
```

The shared package is what makes ‘TypeScript across frontend and backend’ real: one definition of each request schema, enum and permission, used by both sides.

## 3. Backend design

### 3.1 Layers and responsibilities

| Layer        | Responsibility                                                                                                               |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| Routes       | Declare endpoints and the middleware chain for each                                                                          |
| Middleware   | Authentication, project context, permission check, validation, rate limiting, errors                                         |
| Controllers  | Translate HTTP to a service call and the result to the response envelope. No business rules and no Prisma.                   |
| Services     | Business rules, state machines, transactions                                                                                 |
| Repositories | Optional. Add one only for complex or reused queries (dashboard, test case search). Otherwise services call Prisma directly. |
| Schemas      | Zod request and response schemas from `packages/shared`                                                                      |

**Middleware order:** request ID → pino-http → Helmet → CORS (development only) → per-IP rate limiters → JSON body parser (100 kb limit) → cookie parser → per-email rate limiters → `/api/v1` routes → static SPA files → 404 → error handler.

### 3.2 Request lifecycle

Example: a tester records a result.

1. `authenticate` verifies the access token (algorithm pinned to HS256).
2. `projectContext` loads the membership for `:projectId` together with the user’s active flag. No membership means 404.
3. `requirePermission('result:record')` checks the shared permission map against the member’s role.
4. `validate` parses params, query and body with Zod in strict mode (unknown fields are rejected).
5. The controller calls the service.
6. The service loads the run case **scoped by project** (`where: { id, testRun: { projectId } }`), checks the run is not completed, then writes the result, updates the run case status and moves the run to In Progress inside one transaction.
7. The controller returns `{ data }` with status 201.
8. React Query invalidates the run and dashboard queries.

**Anti-IDOR rule:** every Prisma query on a project resource includes `projectId` (directly or through a relation). A resource ID alone is never trusted.

### 3.3 Permission map

One shared source of truth, unit-tested against the [permission matrix](01-charter-and-prd.md#22-project-permission-matrix).

```ts
// packages/shared/src/permissions.ts
export const PERMISSIONS = {
  'project:update': ['ADMIN'],
  'member:manage': ['ADMIN'],
  'case:write': ['ADMIN', 'QA'],
  'run:write': ['ADMIN', 'QA'],
  'result:record': ['ADMIN', 'QA'],
  'defect:create': ['ADMIN', 'QA'],
  'defect:verify': ['ADMIN', 'QA'],
  'defect:comment': ['ADMIN', 'QA', 'DEVELOPER'],
  'project:read': ['ADMIN', 'QA', 'DEVELOPER'],
} as const;
```

```ts
// route example
router.post(
  '/projects/:projectId/test-cases',
  authenticate,
  projectContext,
  requirePermission('case:write'),
  validate(createTestCaseSchema),
  controller.create,
);
```

Assignee-dependent rules (start or resolve a defect, self-assign) are checked in the service because they need the record.

### 3.4 Errors and OpenAPI

**Errors:** services throw `AppError(code, httpStatus, message, details?)`. The error handler maps it to the standard error shape and maps known Prisma errors (unique violation → 409, record not found → 404). Unknown errors become 500 with a generic message and are logged with the request ID; stack traces never reach the client.

**OpenAPI:** register each route’s Zod schemas with `@asteasolutions/zod-to-openapi` so the spec cannot drift from validation.

## 4. Frontend design

```text
frontend/src/
├── app/            (router, providers, layouts, route guards)
├── features/
│   ├── auth/ projects/ suites/ test-cases/ runs/ defects/ dashboard/ admin/
│   │   └── each: api/ (query hooks), components/, pages/
├── components/ui/  (buttons, inputs, table, dialog, toast, empty state)
├── lib/            (apiClient.ts, queryClient.ts, permissions helper)
└── main.tsx
```

**Conventions**

- Server state lives in TanStack Query; local UI state in components. No global store in the MVP.
- `apiClient` wraps `fetch`: adds the Bearer token held **in memory only**, and on a 401 performs one single-flight call to `/auth/refresh` and retries. If refresh fails, the user is sent to login.
- On page load the app calls `/auth/refresh` once to restore the session from the cookie.
- Forms use React Hook Form with the shared Zod schema as resolver, so client and server validate identically.
- `useCan(permission)` reads the shared permission map for UI hints; the backend remains the authority.
- Vite dev server proxies `/api` to the backend, so development is also same-origin.

**Pages**

| Route                           | Page                                                           | Roles                       |
| ------------------------------- | -------------------------------------------------------------- | --------------------------- |
| /login, /register               | Authentication                                                 | Public                      |
| /projects                       | Project list and create                                        | Authenticated               |
| /projects/:id                   | Dashboard                                                      | Members                     |
| /projects/:id/cases             | Suite tree, case list, case detail and editor, version history | Members (edit: ADMIN, QA)   |
| /projects/:id/runs              | Run list, create run                                           | Members (create: ADMIN, QA) |
| /projects/:id/runs/:runId       | Run execution view, record result, run report                  | Members (record: ADMIN, QA) |
| /projects/:id/defects           | Defect list and filters                                        | Members                     |
| /projects/:id/defects/:defectId | Defect detail, transitions, timeline, comments                 | Members                     |
| /projects/:id/members           | Member management                                              | ADMIN                       |
| /projects/:id/settings          | Project settings, archive                                      | ADMIN                       |
| /admin/users                    | User management                                                | System ADMIN                |
| /profile                        | Profile and password                                           | Authenticated               |

## 5. Authentication design

| Item                                  | Design                                                                                                                                                                                                           |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Access token                          | JWT (HS256), 15 minutes, claims `sub`, `role` (system), `iat`, `exp`. Sent as a Bearer header, kept in memory. Secret is at least 32 random bytes from the environment.                                          |
| Refresh token                         | Random 256-bit opaque value, 7 days, delivered in an httpOnly, Secure, SameSite=Strict cookie scoped to the auth path. Only its SHA-256 hash is stored.                                                          |
| Rotation                              | Each refresh issues a new token in the same family and marks the old one revoked and replaced.                                                                                                                   |
| Reuse detection                       | Presenting a revoked token revokes the whole family and returns 401.                                                                                                                                             |
| Logout, password change, deactivation | Revoke the family or all of the user’s tokens.                                                                                                                                                                   |
| Hashing                               | Argon2id with at least the OWASP minimum parameters (19 MiB memory, 2 iterations, 1 lane), tuned to roughly 100–250 ms on the production host.                                                                   |
| Timing                                | When the email is unknown, still verify against a dummy hash so response time does not reveal valid emails.                                                                                                      |
| Rate limits                           | Login and register: 10 attempts per 15 minutes per IP and per email. Refresh: moderate limit. In-memory store is acceptable for one instance; document the limitation.                                           |
| Password policy                       | 10–128 characters; no composition rules; reject the most common passwords if a small blocklist is added.                                                                                                         |
| CSRF                                  | Cookie is SameSite=Strict and used only by `/auth/refresh` and `/auth/logout`, which also require a custom header and a matching Origin. All other calls use the Bearer header and are not cookie-authenticated. |
| First admin                           | `prisma db seed` creates it from `ADMIN_EMAIL` and `ADMIN_PASSWORD`.                                                                                                                                             |

**Why same-origin matters:** hosting the SPA and API on different default domains (for example *.vercel.app and *.onrender.com) makes the refresh cookie third-party, which modern browsers block. In production one container serves both (see [Deployment](#10-deployment-and-devops)), so there is no CORS and no cross-site cookie problem.

## 6. API conventions

All endpoints are under `/api/v1`. Every project resource is nested under `/projects/:projectId`. The full endpoint list, request and response schemas and required permissions are in the generated OpenAPI documentation (`/api/docs`).

### 6.1 Conventions

| Topic              | Convention                                                                                                                                                                                                      |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Success envelope   | `{ "data": ..., "meta": { ... } }`; `meta` appears on lists                                                                                                                                                     |
| Error envelope     | `{ "error": { "code": "VALIDATION_ERROR", "message": "...", "details": [...], "requestId": "..." } }`                                                                                                           |
| Status codes       | 200, 201, 204; 400 validation; 401 unauthenticated; 403 forbidden (member without permission); 404 not found or not a member; 409 conflict (version, state, duplicate, archived); 429 rate limited; 500 generic |
| Pagination         | `page` (default 1) and `pageSize` (default 20, max 100). `meta` has `page`, `pageSize`, `total`, `totalPages`.                                                                                                  |
| Sorting, filtering | `sort=-updatedAt`; filters as plain query parameters; unknown parameters rejected.                                                                                                                              |
| IDs                | UUIDs in URLs; human keys (TC-12, BUG-7) are display fields.                                                                                                                                                    |
| Dates              | ISO 8601 in UTC.                                                                                                                                                                                                |
| Responses          | Explicit field selection; password hashes and token data are never returned.                                                                                                                                    |

### 6.2 Resource map

```text
/auth/*                                  register, login, refresh, logout
/users/me                                own profile, password change
/admin/users                             system admin: users
/projects                                list, create
/projects/:projectId                     details, update, archive, unarchive
  /members                               project membership
  /suites                                suite tree
  /test-cases                            cases, versions, history, move, archive
  /runs                                  runs, complete, report
    /:runId/cases                        run cases, assignment
      /:runCaseId/results                record and list results
  /defects                               defects, assign, transitions, links
    /:defectId/comments, /events         discussion and history
  /dashboard                             project metrics
/health, /health/ready                   liveness, readiness
/docs                                    Swagger UI
```

Example: recording a result.

```text
POST /api/v1/projects/{projectId}/runs/{runId}/cases/{runCaseId}/results
{ "status": "FAILED", "actualResult": "Error 500 after submit", "notes": "Chrome 126" }

201 { "data": { "id": "...", "status": "FAILED", "executedAt": "2026-12-05T08:30:00Z" } }
```

## 7. Security

Security is a design requirement from day one, not a final review.

### 7.1 Controls

| Area             | Control                                                                                                                                               |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Passwords        | Argon2id, never logged, never returned                                                                                                                |
| Tokens           | Short-lived access token in memory; rotating, hashed, revocable refresh token in an httpOnly Secure SameSite=Strict cookie                            |
| Authorization    | Shared permission map enforced by middleware; project-scoped queries; 404 for non-members                                                             |
| Input validation | Strict Zod schemas on params, query and body; unknown fields rejected (prevents mass assignment)                                                      |
| Output           | Explicit field selection and response schemas; no internal fields or stack traces                                                                     |
| SQL              | Prisma parameterised queries; `$queryRaw` only with tagged templates                                                                                  |
| Rate limiting    | Auth endpoints and a general per-IP limit                                                                                                             |
| Resource limits  | 100 kb JSON body limit; page size cap of 100; max steps per test case (for example 50); max cases per run creation request (for example 500)          |
| HTTP headers     | Helmet with a strict Content-Security-Policy (self only); HSTS in production                                                                          |
| CORS             | Disabled in production (same origin); a single explicit origin in development                                                                         |
| Frontend         | No `dangerouslySetInnerHTML`; descriptions rendered as plain text                                                                                     |
| Secrets          | Environment variables only; `.env` git-ignored; startup fails if required secrets are missing or too short; secret scanning enabled on the repository |
| Dependencies     | Dependabot, `npm audit --omit=dev` in CI, lockfile committed                                                                                          |
| Logging          | Structured logs with request ID; Authorization header, cookies and passwords redacted                                                                 |
| Accounts         | Deactivation revokes tokens; generic login errors; registration can be switched off                                                                   |

### 7.2 OWASP API Security Top 10 (2023) mapping

| Risk                                                 | How TMP addresses it                                                         |
| ---------------------------------------------------- | ---------------------------------------------------------------------------- |
| API1 Broken object level authorization               | Project-scoped queries, membership check on every route, cross-project tests |
| API2 Broken authentication                           | Argon2id, rotation and reuse detection, rate limits, generic errors          |
| API3 Broken object property level authorization      | Strict Zod input, explicit response fields                                   |
| API4 Unrestricted resource consumption               | Body, page and collection limits, rate limits                                |
| API5 Broken function level authorization             | Permission map plus transition table, matrix-driven tests                    |
| API6 Unrestricted access to sensitive business flows | Rate limits on register and login; registration toggle                       |
| API7 Server-side request forgery                     | No user-supplied URLs are fetched in the MVP                                 |
| API8 Security misconfiguration                       | Helmet, no stack traces, strict env validation, CORS off in production       |
| API9 Improper inventory management                   | Versioned `/api/v1`, OpenAPI as the single inventory                         |
| API10 Unsafe consumption of APIs                     | No third-party API consumed in the MVP                                       |

### 7.3 Known limitations to document

- Duplicate-email registration reveals that an email exists (no email verification in the MVP); mitigated by rate limiting.
- In-memory rate limiting works for a single instance only.
- No password reset until v1.1.
- No separate rate limit on password change (it needs a valid access token).

## 8. Testing strategy

Tests are written in the same milestone as the feature, never postponed.

### 8.1 Test types

| Type               | Tools                                            | Scope                                                                           |
| ------------------ | ------------------------------------------------ | ------------------------------------------------------------------------------- |
| Unit               | Vitest                                           | State machines, permission map, metric calculations, token logic, version rules |
| Integration        | Vitest + Supertest + real PostgreSQL             | Each endpoint with the real database, transactions, constraints, triggers       |
| Frontend component | Vitest + React Testing Library                   | Forms, role-aware controls, error and empty states                              |
| End-to-end         | Playwright                                       | The five critical journeys below, against the full stack                        |
| Manual API checks  | Postman or Swagger UI                            | Exploratory; optionally exported collection                                     |
| Security           | Manual review, Burp Suite Community, `npm audit` | OWASP mapping in 7.2                                                            |

### 8.2 Test environment

- Integration tests run against a dedicated PostgreSQL test database (port 5433 in docker-compose, a service container in CI). No database mocking.
- Migrations are applied once in global setup; tables are truncated between tests; data is created through factory helpers (user, project, member, suite, case, run, defect).
- Integration tests run in a single worker so truncation never collides; split by schema later only if the suite becomes slow.
- E2E runs against the Docker build with a freshly migrated and seeded database; a test-only reset script restores the seed before each spec file.
- Never share state between tests; each test creates what it needs.

### 8.3 Must-have scenarios

**Authentication**

- Invalid credentials never authenticate; the message is identical for unknown email and wrong password.
- Expired or tampered access token is rejected; a token with a different algorithm is rejected.
- Reusing a rotated refresh token revokes the family.
- Deactivated user cannot log in or refresh.

**Authorization**

- A matrix-driven test iterates every protected endpoint × role (non-member, DEVELOPER, QA, ADMIN, system ADMIN) and compares the result with the [permission matrix](01-charter-and-prd.md#22-project-permission-matrix).
- A user cannot read or modify another project’s resource even with a valid resource ID.
- Archived project rejects every write.
- The last project ADMIN cannot be removed or demoted.

**Test cases and runs**

- Editing a case creates a new version and leaves earlier versions and their results unchanged.
- A run case keeps showing the version it was created with after the case is edited.
- A stale `baseVersion` returns 409.
- Two concurrent case creations get different TC numbers.
- Archived cases cannot be added to a run; completed runs reject results.
- Recording a second result keeps the first; the run case shows the latest status.
- Direct SQL UPDATE or DELETE on results and versions fails because of the triggers.

**Defects**

- Every valid transition succeeds and writes an event; every invalid transition returns 409.
- Resolve without a resolution fails; reopen without a comment fails.
- Only Failed or Blocked results of the same project can be linked.
- A developer can only move defects assigned to them.

**Dashboard**

- Given a fixed dataset, every metric equals the hand-computed value from the [metrics definitions](01-charter-and-prd.md#34-metrics-definitions) (pass rate with and without Blocked, empty project returns —, archived cases excluded).

### 8.4 End-to-end journeys

1. Register, log in, create a project, add a QA and a developer member.
2. Build a suite tree and a test case, edit it, see version history.
3. Create a run, record Pass, Fail and Blocked, retest a failure, complete the run.
4. Create a defect from a failed result and move it through its whole lifecycle with the correct roles.
5. Role checks in the UI: a developer sees no create or execute controls; a non-member gets Not found.

### 8.5 Quality gates

- Coverage thresholds are set per critical module (auth, permissions, defects, execution, dashboard), for example 80% lines, and used as a guard, not as proof of correctness.
- CI fails on lint errors, type errors, failing tests or a failing build.

## 9. Non-functional requirements

| Category            | Target                                                                                                     | How to verify                                                                                                                 |
| ------------------- | ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Performance         | List endpoints p95 under 300 ms and dashboard p95 under 500 ms with 10,000 cases and 50,000 results        | `perf` seed (see [03-data-model-and-api.md](03-data-model-and-api.md#6-seed-data)) + autocannon or k6, plus `EXPLAIN ANALYZE` |
| Scalability of data | All list endpoints paginated; every foreign key and every filtered or sorted column indexed                | Schema review, query plans                                                                                                    |
| Security            | No critical or high findings from `npm audit --omit=dev`; OWASP mapping complete                           | CI, manual review                                                                                                             |
| Reliability         | History is never lost: results, versions and events are append-only; multi-record writes are transactional | Integration tests, trigger tests                                                                                              |
| Availability        | Readiness endpoint reflects database health; graceful shutdown on SIGTERM                                  | Manual check, container restart test                                                                                          |
| Maintainability     | Controllers contain no business rules or Prisma calls; strict TypeScript; no lint warnings                 | ESLint rules, review                                                                                                          |
| Testability         | Critical logic covered as in 8.3                                                                           | CI coverage report                                                                                                            |
| Usability           | Loading, empty and error states on every screen; keyboard-reachable controls; labels on all inputs         | Component tests, manual pass, Lighthouse accessibility check                                                                  |
| Documentation       | Setup in under 10 minutes from a clean clone; OpenAPI always matches the code                              | Fresh-clone test, generated spec                                                                                              |

## 10. Deployment and DevOps

### 10.1 Topology

One Docker image contains the compiled backend and the built frontend. Express serves `/api/v1` and the static SPA (with a fallback to `index.html`). A managed PostgreSQL database sits behind it.

```text
Browser ──HTTPS──> Container (Express: /api/v1 + static SPA) ──> Managed PostgreSQL
```

Benefits: one deployment, same origin, no CORS, refresh cookie works, and the demo is easy to run.

### 10.2 Dockerfile outline

1. Build stage: install workspace dependencies, build `packages/shared`, build the frontend, build the backend, generate the Prisma client.
2. Runtime stage: slim Node image, production dependencies only, copy build output, run as a non-root user, `NODE_ENV=production`.
3. Start command runs the server; migrations run as a separate release step (`prisma migrate deploy`), not inside every container start.

If the Argon2 native module fails to install on a minimal image, use an image with the needed prebuilt binaries or add build tools in the build stage only.

### 10.3 Configuration

| Variable                                 | Purpose                              |
| ---------------------------------------- | ------------------------------------ |
| NODE_ENV, PORT, LOG_LEVEL                | Runtime                              |
| DATABASE_URL                             | PostgreSQL connection string         |
| JWT_ACCESS_SECRET                        | At least 32 random bytes             |
| ACCESS_TOKEN_TTL, REFRESH_TOKEN_TTL_DAYS | Token lifetimes (15 minutes, 7 days) |
| ALLOW_REGISTRATION                       | true or false                        |
| ADMIN_EMAIL, ADMIN_PASSWORD              | Used only by the seed script         |
| CORS_ORIGIN                              | Development only                     |

Validate all variables with Zod at startup and fail fast. Commit `.env.example`, never `.env`.

### 10.4 CI/CD

| Workflow     | Trigger                                  | Steps                                                                                                                                                                                                                                                           |
| ------------ | ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ci.yml`     | Pull request and push                    | Install with cache → lint and format check → type check (all workspaces) → unit tests → integration tests with a Postgres service container → `prisma migrate deploy` on the test DB → build frontend and backend → `npm audit --omit=dev` → Docker image build |
| E2E job      | Push to main and PRs touching UI or API  | Start the stack from the image, seed, run Playwright, upload traces on failure                                                                                                                                                                                  |
| `deploy.yml` | Push to main, only after CI and E2E pass | Build and push the image to GitHub Container Registry → run migrations → deploy → smoke test `/health/ready`                                                                                                                                                    |

Set up `ci.yml` in Milestone 0 with a trivial test so every later milestone starts with a green pipeline.

### 10.5 Hosting

Pick in Milestone 8 and re-check current free-tier terms then, because they change. Any host that runs a Docker web service plus managed PostgreSQL works (for example Render, Fly.io or Railway for the container, and Neon, Supabase or the host’s own Postgres for the database). Free tiers may sleep and have cold starts, and some free databases expire. Mention the cold start in the README so the demo is not mistaken for a bug.

### 10.6 Operations

- Logs: structured JSON to stdout with request ID.
- Health: `/health` (liveness) and `/health/ready` (checks the database); an external uptime check on the readiness endpoint.
- Optional error tracking (for example Sentry) after the MVP is stable.
- Backups: use the database provider’s backups; document the restore procedure once.
- Migrations: forward-only; test every migration on a copy of the seeded database; document rollback by restoring a backup.
- Demo data: the public demo may be reset on a schedule; document it.

## 11. Decision log

| Decision                             | Chosen                                                                                                                                                                                                                                                                               | Alternative considered                                                                                   |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| Who creates projects                 | Any authenticated user, who becomes project ADMIN                                                                                                                                                                                                                                    | Only system ADMIN                                                                                        |
| Pass rate                            | Passed ÷ (Passed + Failed); Blocked reported separately                                                                                                                                                                                                                              | Include Blocked in executed tests                                                                        |
| Suite structure                      | Tree, depth up to 3                                                                                                                                                                                                                                                                  | Flat suites                                                                                              |
| Test case content versioning         | Immutable versions, run cases pin a version                                                                                                                                                                                                                                          | Copy a snapshot into each run case                                                                       |
| Deployment                           | Single container serving API and SPA                                                                                                                                                                                                                                                 | Separate frontend and API hosts with a custom domain                                                     |
| Workspace tool                       | npm workspaces                                                                                                                                                                                                                                                                       | pnpm workspaces                                                                                          |
| Descriptions                         | Plain text                                                                                                                                                                                                                                                                           | Markdown                                                                                                 |
| Registration                         | Open, switchable with `ALLOW_REGISTRATION`                                                                                                                                                                                                                                           | Admin-created accounts only                                                                              |
| Refresh token lifetime               | 7 days                                                                                                                                                                                                                                                                               | Shorter or longer                                                                                        |
| Repository layer                     | Optional, only for complex queries                                                                                                                                                                                                                                                   | One repository per module                                                                                |
| API documentation                    | Generated OpenAPI from Zod schemas                                                                                                                                                                                                                                                   | Hand-written endpoint list                                                                               |
| Tailwind setup                       | Tailwind v4 with `@theme` design tokens in `index.css`                                                                                                                                                                                                                               | Tailwind v3 with `tailwind.config.js`                                                                    |
| Fonts                                | Self-hosted via Fontsource (CSP stays self-only)                                                                                                                                                                                                                                     | Google Fonts                                                                                             |
| Visual style                         | Cool slate and teal; status colours and left stripe                                                                                                                                                                                                                                  | Default cream and terracotta or dark themes                                                              |
| Audit findings in Prisma CLI         | Override `deepmerge-ts` 8.0.0 and `effect` 3.22.1 (dev tooling only); Prisma 7 upgrade is a separate task                                                                                                                                                                            | `npm audit fix --force` (jumps to Prisma 7); relax CI to critical only                                   |
| Request ID                           | Generated inside pino-http, never trusted from the client                                                                                                                                                                                                                            | Separate request-id middleware file                                                                      |
| JWT library                          | `jose` (HS256, algorithm pinned on verify), pinned exact                                                                                                                                                                                                                             | `jsonwebtoken`                                                                                           |
| Argon2 parameters                    | Explicit OWASP minimum (19 MiB, 2 iterations, 1 lane); cheap parameters when `NODE_ENV=test`; argon2 pinned at 0.45.2                                                                                                                                                                | Library defaults (m=65536, t=3, p=4)                                                                     |
| Refresh rotation                     | Claim the old token with a conditional update; a failed claim counts as reuse and revokes the family                                                                                                                                                                                 | Read-then-write without a guard (race between two refreshes)                                             |
| Test database reset                  | `TRUNCATE` before each test, only for files under `tests/integration/`                                                                                                                                                                                                               | Reset before every test file, including unit tests                                                       |
| Dependabot                           | npm minor and patch grouped into one weekly PR; major bumps of prisma, typescript, @types/node and the node image ignored (manual upgrade tasks)                                                                                                                                     | One PR per package; accept all majors                                                                    |
| Authenticate middleware              | Verifies the JWT, then loads the user from the database on every request; role and active flag come from the database                                                                                                                                                                | Trust the JWT claims until expiry (deactivation and role changes lag by up to 15 minutes)                |
| Refresh and logout CSRF defence      | SameSite=Strict cookie scoped to `/api/v1/auth`, plus required `X-Requested-With: tmp-web` header and an Origin-to-Host match when Origin is sent                                                                                                                                    | Cookie and SameSite only                                                                                 |
| Auth rate limiting                   | `express-rate-limit`, in-memory; per-IP limiters before the body parser, per-email limiters after it (they need the email); successful logins are not counted; limits are raised in tests                                                                                            | One limiter before the parser; per-IP only                                                               |
| Register response                    | 201 with the user only, no session; client logs in afterwards                                                                                                                                                                                                                        | Auto-login on register                                                                                   |
| Password change                      | Verifies the current password, then updates the hash and revokes all refresh tokens in one transaction; 204, client logs in again; wrong current password is 400 (not 401, which would trigger the client refresh loop); access tokens stay valid until they expire (max 15 minutes) | Revoke nothing; keep the current session alive                                                           |
| Admin user API                       | `GET /admin/users` (search, filters, pagination) and one `PATCH /admin/users/:id` for `systemRole` and `isActive`; guarded by `authenticate` then `requireSystemAdmin`                                                                                                               | Separate endpoints for deactivate, reactivate and role                                                   |
| Last system admin guard              | Inside the update transaction, lock active admin rows with `SELECT ... FOR UPDATE`, then count the other active admins; violation is 409 `LAST_SYSTEM_ADMIN`                                                                                                                         | Count without a lock (two simultaneous demotions can both pass)                                          |
| Params and query validation          | Controllers parse `req.params` and `req.query` with shared Zod schemas, because Express 5 `req.query` is read-only; `validate` stays body-only                                                                                                                                       | Middleware that replaces `req.query`                                                                     |
| Admin seed                           | `seedAdmin()` in `prisma/seed-admin.ts`, idempotent; an existing user with that email is promoted and reactivated, password untouched                                                                                                                                                | Fail when the email exists; reset the password on every seed                                             |
| Frontend session state               | Access token and user in an in-memory store (`lib/session.ts`), read with `useSyncExternalStore`; never persisted; restored by one `/auth/refresh` call on page load                                                                                                                 | localStorage (readable by XSS); React context (the API client could not read it)                         |
| Refresh on 401                       | `apiClient` retries a request once after a shared single-flight `/auth/refresh`; public calls (login, register) pass `authenticated: false`; a 401 from refresh clears the session, network errors and 5xx do not                                                                    | One refresh per failed request (parallel refreshes rotate the token twice and trip reuse detection)      |
| Frontend test setup                  | Vitest with jsdom and Testing Library; config in `apps/frontend/vitest.config.ts`, separate from `vite.config.ts`                                                                                                                                                                    | A `test` block inside `vite.config.ts`                                                                   |
| Auth forms                           | React Hook Form with `zodResolver` and the shared strict schemas; the form holds only the schema fields (no confirm-password field); server errors map to messages, `EMAIL_TAKEN` becomes a field error                                                                              | Hand-written validation; extra client-only fields                                                        |
| Route guards                         | `RequireAuth` (anonymous goes to `/login` with `state.from`) and `PublicOnly` (signed-in users go to `from`); `from` is accepted only if it is an internal path                                                                                                                      | Redirect inside each page; trust `from` blindly (open redirect)                                          |
| Sign out                             | `signOut()` calls `/auth/logout`, then always clears the local session and the query cache, even if the server is unreachable                                                                                                                                                        | Clear only after a successful server call                                                                |
| Profile name update                  | `updateProfile()` PATCHes `/users/me`, parses the user with `parseUserPayload`, and calls `setSession(user, currentToken)`; the token is read after the request because a refresh may have replaced it                                                                               | Refetch the profile; keep a stale session user                                                           |
| Password change on the client        | `changePassword()` calls the endpoint, then clears the session and the query cache; `RequireAuth` redirects to `/login`; a wrong current password is a field error (400, no refresh loop)                                                                                            | Keep the session alive (all refresh tokens are revoked, so it would expire soon); navigate from the page |
| Sign-in notice after password change | One-shot module flag in `features/auth/lib/passwordNotice.ts`, read once by `LoginPage` with `useState`; never persisted                                                                                                                                                             | Router state (races with the `RequireAuth` redirect); sessionStorage                                     |
