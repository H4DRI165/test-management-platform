# Documentation Index, Roadmap and Progress Tracker

Version 1.1 | 17 December 2026 | Status: Active

This is the entry point for the Test Management Platform (TMP) documentation. The repository README is the quick-start guide; this set records the product baseline, design and delivery plan.

## 1. Document index

| Document                                             | Purpose                                                                 |
| ---------------------------------------------------- | ----------------------------------------------------------------------- |
| [01-charter-and-prd.md](01-charter-and-prd.md)       | Charter, product scope, roles, domain rules and functional requirements |
| [02-architecture.md](02-architecture.md)             | Architecture, technical decisions, security, deployment and operations  |
| [03-data-model-and-api.md](03-data-model-and-api.md) | Data model, persistence invariants, transactions, queries and seed data |
| [04-test-plan.md](04-test-plan.md)                   | Test levels, traceability, critical scenarios and quality gates         |
| [05-engineering-guide.md](05-engineering-guide.md)   | Development workflow, environment, conventions and definition of done   |
| [CHANGELOG.md](../CHANGELOG.md)                      | Release history                                                         |

The API endpoint reference is generated from the implementation and served at `/api/docs`.

## 2. How to use this tracker

Milestones are delivered as small vertical slices: API, UI, automated checks and documentation move together. Each sub-phase should be small enough to finish and review independently. Mark a sub-phase **Done** only when its “Done when” check is met; update the milestone overview only after its exit gate passes. Use **In progress**, **Not started** or **Blocked** for sub-phase status. Reorder or split work when implementation reveals a better sequence, while keeping requirement coverage intact.

## 3. Milestone overview

| Milestone | Scope                                                                               | Status   |
| --------- | ----------------------------------------------------------------------------------- | -------- |
| M0        | Foundation: monorepo, shared package, database, configuration, health checks and CI | Complete |
| M1        | Authentication and user profile                                                     | Complete |
| M2        | Projects, membership and authorization                                              | Planned  |
| M3        | Suites and versioned test cases                                                     | Planned  |
| M4        | Test runs and append-only results                                                   | Planned  |
| M5        | Defects and workflow                                                                | Planned  |
| M6        | Dashboard and reports                                                               | Planned  |
| M7        | Hardening, security, accessibility and documentation                                | Planned  |
| M8        | Production deployment and demo                                                      | Planned  |

## 4. Detailed milestones and sub-phases

Estimates assume about 10–12 hours per week. They are planning ranges, not commitments; re-estimate from observed pace. Difficulty is relative to this project: **Easy** (small, isolated), **Medium** (several components or domain rules), **Hard** (cross-cutting, concurrency, security or deployment). Every implementation sub-phase includes appropriate tests and documentation updates even where the table calls these out only in the done check.

### Milestone 0: Foundation (Complete)

**Goal:** Establish a reproducible monorepo and delivery pipeline.

| ID  | Sub-phase                                            | Difficulty | Status | Done when                                                                        |
| --- | ---------------------------------------------------- | ---------- | ------ | -------------------------------------------------------------------------------- |
| 0.1 | Create npm workspaces and repository skeleton        | Medium     | Done   | Backend, frontend and shared package install from the root workspace.            |
| 0.2 | Configure TypeScript, linting and formatting         | Medium     | Done   | Typecheck, lint and format checks run from documented commands.                  |
| 0.3 | Set up Prisma, PostgreSQL and environment validation | Medium     | Done   | A clean local database can be configured and migrated without committed secrets. |
| 0.4 | Add health/readiness endpoints and Docker foundation | Medium     | Done   | Health reports app/database readiness and the container build is defined.        |
| 0.5 | Add CI and clean-clone setup instructions            | Medium     | Done   | CI runs on pushes and the README describes local setup.                          |

**Exit gate:** CI is green, readiness health check works and clean-clone setup is documented.

### Milestone 1: Authentication (Complete)

**Goal:** Support account lifecycle and authenticated user management. Requirements: AUTH-01–AUTH-05, USR-01.

| ID  | Sub-phase                                                             | Difficulty | Status | Done when                                                                              |
| --- | --------------------------------------------------------------------- | ---------- | ------ | -------------------------------------------------------------------------------------- |
| 1.1 | Implement registration, password hashing and duplicate-email handling | Medium     | Done   | Registration validation and duplicate behavior are covered; the frontend can register. |
| 1.2 | Implement login, access tokens and refresh-cookie issuance            | Medium     | Done   | Valid and invalid login paths behave as specified and are tested.                      |
| 1.3 | Implement refresh rotation, reuse detection and logout                | Hard       | Done   | Rotation, family revocation on reuse and cookie clearing are verified.                 |
| 1.4 | Implement authenticated profile read/update and password change       | Medium     | Done   | Profile flows work; password change checks current password and revokes sessions.      |
| 1.5 | Implement admin user management and system-admin seed                 | Medium     | Done   | Admin protections work and seed behavior is repeatable.                                |
| 1.6 | Add auth screens, route guards and auth-focused CI coverage           | Medium     | Done   | Register/login/profile journeys work and CI checks the implemented auth slice.         |

**Exit gate:** Authentication behavior, including refresh-token reuse handling, is covered; system-admin seed works.

### Milestone 2: Projects and members (Planned)

**Goal:** Establish project boundaries and role-based access. Requirements: PRJ-01–PRJ-04.

| ID  | Sub-phase                                                    | Difficulty | Status      | Done when                                                                                     |
| --- | ------------------------------------------------------------ | ---------- | ----------- | --------------------------------------------------------------------------------------------- |
| 2.1 | Define project and membership schema/migrations              | Medium     | Not started | Project ownership, unique membership and role constraints are migrated and documented.        |
| 2.2 | Add project create/list/read/update/archive services and API | Medium     | Not started | Creator becomes ADMIN; lists are scoped; archived-project writes are rejected.                |
| 2.3 | Add membership management and last-admin protection          | Hard       | Not started | Add/change/remove member operations work and the last ADMIN cannot be removed or demoted.     |
| 2.4 | Add project context and membership authorization middleware  | Hard       | Not started | Requests resolve a project membership before accessing project resources.                     |
| 2.5 | Define shared permission map and enforce route permissions   | Hard       | Not started | Backend permissions use the shared matrix and every current route has an explicit permission. |
| 2.6 | Build project switcher, project list and member screens      | Medium     | Not started | A user can select a project and manage members according to their role.                       |
| 2.7 | Add authorization matrix and cross-project tests             | Hard       | Not started | Role matrix passes and a non-member cannot infer project/resource existence.                  |

**Exit gate:** Permission matrix is exercised for all implemented endpoints; cross-project access does not leak project existence.

### Milestone 3: Suites and test cases (Planned)

**Goal:** Create and maintain an organized, traceable test library. Requirements: SUI-01–SUI-02, CAS-01–CAS-05.

| ID  | Sub-phase                                                          | Difficulty | Status      | Done when                                                                           |
| --- | ------------------------------------------------------------------ | ---------- | ----------- | ----------------------------------------------------------------------------------- |
| 3.1 | Add suite and case-version schema, counters and migration          | Hard       | Not started | Prisma models support hierarchy, version snapshots and atomic TC numbering.         |
| 3.2 | Implement suite tree read/create/rename/reorder                    | Medium     | Not started | Suites return as an ordered tree and sibling naming rules are enforced.             |
| 3.3 | Implement suite moves, depth/cycle checks and archival             | Hard       | Not started | Depth is capped at 3, cycles are rejected and archive rules match the PRD.          |
| 3.4 | Implement test-case creation with ordered steps and version 1      | Medium     | Not started | A valid case receives the next project TC number and immutable initial content.     |
| 3.5 | Implement case editing, version history and optimistic concurrency | Hard       | Not started | Edits append a version; stale `baseVersion` returns 409 without partial writes.     |
| 3.6 | Implement case move/archive and unarchive constraints              | Medium     | Not started | Identity operations do not create content versions and archival preserves history.  |
| 3.7 | Add case search, filters, sorting and pagination                   | Medium     | Not started | Supported query combinations return stable, project-scoped pages.                   |
| 3.8 | Add database triggers and service invariant tests                  | Hard       | Not started | Version/step history mutation is rejected and service-only invariants are covered.  |
| 3.9 | Build suite and test-case authoring/list/history UI                | Medium     | Not started | QA/Admin users can organize, search and edit cases; other roles cannot mutate them. |

**Exit gate:** Versioning, concurrency, suite-cycle and archive rules are verified; a run-independent case authoring journey works end to end.

### Milestone 4: Runs and results (Planned)

**Goal:** Execute a pinned snapshot of selected test cases and preserve result history. Requirements: RUN-01–RUN-03, RES-01–RES-03.

| ID  | Sub-phase                                                              | Difficulty | Status      | Done when                                                                              |
| --- | ---------------------------------------------------------------------- | ---------- | ----------- | -------------------------------------------------------------------------------------- |
| 4.1 | Add run and run-case schema with pinned versions                       | Medium     | Not started | Each run case stores the version current at selection time and is unique per case/run. |
| 4.2 | Implement run create/read/list and add-case operations                 | Medium     | Not started | Active cases can be selected and added while a run is open.                            |
| 4.3 | Implement run-case assignment and completion rules                     | Medium     | Not started | Only eligible project members can be assigned; completed runs reject writes.           |
| 4.4 | Implement append-only result recording and run state updates           | Hard       | Not started | Result insert, current summary and run start transition are atomic.                    |
| 4.5 | Implement retest and execution-history queries                         | Medium     | Not started | Retests append records and history shows the pinned test content and all outcomes.     |
| 4.6 | Add database append-only triggers and transaction/concurrency coverage | Hard       | Not started | Result updates/deletes fail at database level and transaction edge cases pass.         |
| 4.7 | Build run planning and execution UI                                    | Medium     | Not started | QA/Admin can plan, assign, execute and complete a run; result history is visible.      |

**Exit gate:** Result, retest, completed-run and database append-only rules are verified.

### Milestone 5: Defects (Planned)

**Goal:** Track defects through a guarded lifecycle and link them to test evidence. Requirements: DEF-01–DEF-07.

| ID  | Sub-phase                                                           | Difficulty | Status      | Done when                                                                                        |
| --- | ------------------------------------------------------------------- | ---------- | ----------- | ------------------------------------------------------------------------------------------------ |
| 5.1 | Add defect, comment, event and result-link schema                   | Medium     | Not started | Fields, relations, indexes and immutable event history are migrated.                             |
| 5.2 | Implement defect create/read/list with filters and numbering        | Medium     | Not started | BUG numbers are unique per project and list filters/pagination work.                             |
| 5.3 | Implement assignment and editable defect fields                     | Medium     | Not started | Role rules and member-only assignee validation are enforced server-side.                         |
| 5.4 | Implement transition table, resolutions and concurrent-update guard | Hard       | Not started | Every allowed transition succeeds only with required conditions; invalid transitions return 409. |
| 5.5 | Implement defect comments and event timeline                        | Medium     | Not started | Comments follow author-edit rules and events/comments are chronologically readable.              |
| 5.6 | Implement links from defects to failed/blocked results              | Hard       | Not started | Cross-project and non-failed/non-blocked links are rejected transactionally.                     |
| 5.7 | Build defect list/detail/forms and create-from-result flow          | Medium     | Not started | A failed result can seed a defect and users can track it through its lifecycle.                  |

**Exit gate:** Every allowed and rejected transition is covered; result-link rules and role checks pass.

### Milestone 6: Dashboard and reports (Planned)

**Goal:** Make project execution and defect state visible. Requirements: DSH-01–DSH-03. Metric definitions are in [01-charter-and-prd.md](01-charter-and-prd.md#34-metrics-definitions).

| ID  | Sub-phase                                                      | Difficulty | Status      | Done when                                                                            |
| --- | -------------------------------------------------------------- | ---------- | ----------- | ------------------------------------------------------------------------------------ |
| 6.1 | Implement project latest-result aggregation                    | Hard       | Not started | Each active case contributes only its latest result and project scoping is enforced. |
| 6.2 | Implement dashboard metric and defect-severity queries         | Medium     | Not started | Counts, coverage, pass rate and open-defect groups match hand-calculated fixtures.   |
| 6.3 | Implement run report and linked-failure details                | Medium     | Not started | Report counts use only that run's cases and expose failed cases/linked defects.      |
| 6.4 | Implement completed-run pass-rate history                      | Medium     | Not started | The latest 10 completed runs use the documented denominator and zero behavior.       |
| 6.5 | Build dashboard/report UI with loading, empty and error states | Medium     | Not started | Role-appropriate project dashboard and run report are usable end to end.             |
| 6.6 | Measure performance against generated project data             | Hard       | Not started | Seeded query timings are recorded; indexes are added only for measured bottlenecks.  |

**Exit gate:** Metrics match hand-calculated fixtures and performance-seed behavior is measured.

### Milestone 7: Hardening (Planned)

**Goal:** Validate end-to-end behavior and quality before release.

| ID  | Sub-phase                                                     | Difficulty | Status      | Done when                                                                                     |
| --- | ------------------------------------------------------------- | ---------- | ----------- | --------------------------------------------------------------------------------------------- |
| 7.1 | Complete API contract and error-response audit                | Medium     | Not started | OpenAPI covers implemented routes and response/error schemas match runtime behavior.          |
| 7.2 | Complete browser end-to-end journeys                          | Hard       | Not started | Critical user journeys run reliably against a clean test database.                            |
| 7.3 | Review authorization, project isolation and security controls | Hard       | Not started | OWASP mapping is reviewed and no unresolved critical/high issue remains.                      |
| 7.4 | Review performance and database query plans                   | Medium     | Not started | Non-functional targets are measured and any chosen optimizations have evidence.               |
| 7.5 | Complete accessibility and responsive-layout review           | Medium     | Not started | Keyboard, form feedback and tablet layout checks are recorded and defects fixed.              |
| 7.6 | Review dependency health, secrets and operational limitations | Medium     | Not started | Audit is clean or documented; no secrets are present; limitations are current.                |
| 7.7 | Refresh README, screenshots and all documentation             | Medium     | Not started | Clean-clone instructions and docs match shipped behavior; all links and statuses are current. |

**Exit gate:** All non-deployment items in the [definition of done](05-engineering-guide.md#6-definition-of-done) are met.

### Milestone 8: Deployment (Planned)

**Goal:** Publish a usable demo deployment.

| ID  | Sub-phase                                                     | Difficulty | Status      | Done when                                                                                    |
| --- | ------------------------------------------------------------- | ---------- | ----------- | -------------------------------------------------------------------------------------------- |
| 8.1 | Select hosting and record operational constraints             | Medium     | Not started | Hosting choice, secrets, database, storage and cost/availability assumptions are documented. |
| 8.2 | Build and validate the production container                   | Medium     | Not started | Production image starts with production configuration and serves frontend/API correctly.     |
| 8.3 | Prepare production database migrations and recovery procedure | Hard       | Not started | Fresh migration and backup/restore steps are documented and exercised.                       |
| 8.4 | Configure deployment workflow and health checks               | Hard       | Not started | Deployment is repeatable and readiness/liveness checks reflect service health.               |
| 8.5 | Prepare safe demo seed, accounts and reset policy             | Medium     | Not started | Demo data is synthetic; credentials and reset behavior are documented.                       |
| 8.6 | Run post-deploy smoke and end-to-end acceptance               | Medium     | Not started | A fresh deployment supports a complete documented demo journey.                              |
| 8.7 | Publish demo links and release notes                          | Easy       | Not started | README and changelog link to the live demo and record the release.                           |

**Exit gate:** A fresh deployment supports the documented end-to-end demo scenario.

## 5. Scope controls

**Cut first if schedule slips:** pass-rate-by-run chart, case-history timeline polish, run-case assignment UI, comment editing, admin user screen (retain the API).

**Do not cut:** immutable test-case versioning, append-only results, backend authorization, automated tests, CI or a deployable release.

## 6. Risks and mitigations

| Risk                                                | Mitigation                                                                                                                                 |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Scope grows beyond a solo portfolio project         | Keep explicit non-goals; record scope/architecture changes in the [decision log](02-architecture.md#11-decision-log).                      |
| Complex domain rules are implemented inconsistently | Treat the domain rules and permission matrix as acceptance criteria; cover them at service and API boundaries.                             |
| Database constraints do not express all invariants  | Keep service guards and database triggers documented in [03-data-model-and-api.md](03-data-model-and-api.md).                              |
| Release work is deferred behind feature work        | Reserve M7 and M8 for hardening, documentation and deployment; use the [definition of done](05-engineering-guide.md#6-definition-of-done). |

## 7. Progress and approval log

| Date             | Milestone | Update                                                                        |
| ---------------- | --------- | ----------------------------------------------------------------------------- |
| 17 December 2026 | M0–M1     | Foundation and authentication are reported complete in the repository README. |

Sub-phase statuses for M0 and M1 are marked **Done** above. Update this log at milestone gates or when a sub-phase is blocked or materially re-scoped; routine task progress belongs in the project issue/PR workflow.

The project owner reviews each milestone exit gate before starting the next major slice. Record material scope or architecture approvals in the relevant decision record and changelog.
