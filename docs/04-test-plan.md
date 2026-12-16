# Test Plan and Traceability

Version 1.0 | 17 December 2026 | Status: Active

This plan defines how TMP requirements are verified. The detailed requirement identifiers and acceptance criteria are in [01-charter-and-prd.md](01-charter-and-prd.md); architectural quality gates and security controls are in [02-architecture.md](02-architecture.md).

## 1. Test levels

| Level       | Purpose                                                 | Examples                                                              |
| ----------- | ------------------------------------------------------- | --------------------------------------------------------------------- |
| Unit        | Verify isolated domain logic and validation             | Permission decisions, transitions, metric calculations, schemas       |
| Integration | Verify services and persistence against PostgreSQL      | Transactions, token rotation, version pinning, append-only triggers   |
| API         | Verify HTTP contracts, authentication and authorization | Status codes, error bodies, project scoping, pagination               |
| End-to-end  | Verify key user journeys through the browser and API    | Sign in, create project, author cases, execute a run, inspect results |

Use a real PostgreSQL test database for integration tests. Keep test data isolated and deterministic; reset between scenarios. Never use production credentials or personal data in fixtures.

## 2. Test data

- Create synthetic users for system-admin, project-admin, QA and developer roles.
- Use separate projects to verify tenant boundaries and membership behavior.
- Include test cases with multiple immutable versions and runs pinned to different versions.
- Include runs with no results, mixed results and repeated results for the same run case.
- Cover every defect status transition, resolution and result-link rule.
- Use a dedicated performance seed only for measured query/performance checks.

## 3. Requirements traceability

| Area                       | Requirement IDs              | Verification focus                                                                                          |
| -------------------------- | ---------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Authentication and users   | AUTH-01–AUTH-05, USR-01      | Registration/login errors, refresh rotation and reuse detection, logout, password change, admin protections |
| Projects and authorization | PRJ-01–PRJ-04                | Membership scoping, role matrix, archived-project write rejection, last-admin guard                         |
| Suites and cases           | SUI-01–SUI-02, CAS-01–CAS-05 | Tree depth/cycles, numbering, version history, stale-write conflict, search and archive behavior            |
| Runs and results           | RUN-*                        | Pinned case version, assignment, lifecycle, append-only results and retest history                          |
| Defects                    | DEF-*                        | Transition table, assignee rules, resolution, comments/events and result links                              |
| Dashboard and reports      | DASH-*                       | Metric definitions and run-scoped aggregation                                                               |
| Cross-cutting              | NFR-*                        | Configuration, consistent errors, security, performance and strict compilation                              |

Keep this table synchronized with the requirement IDs in the PRD as features are implemented. Architecture-specific must-have scenarios are listed in [02-architecture.md](02-architecture.md#83-must-have-scenarios).

## 4. Must-have domain scenarios

1. Editing a test case creates a new version; a run created before the edit still displays and executes the pinned version.
2. A stale `baseVersion` is rejected with a conflict and does not create a version.
3. A result cannot be updated or deleted; retesting appends a new result and changes only the run case's current summary.
4. A completed run rejects writes; its cases and results remain readable.
5. Every allowed defect transition succeeds only for an authorized actor and valid preconditions; every other transition returns the documented conflict.
6. A user outside a project cannot read or mutate its resources; responses do not reveal whether the project exists.
7. A result linked to a defect must be failed or blocked and belong to the same project.
8. Dashboard totals, execution coverage and pass rate agree with hand-calculated data, including zero-denominator behavior.
9. Refresh-token reuse revokes the token family; inactive users cannot continue using a refresh token.

## 5. Entry and exit rules

**Entry:** the relevant requirement is understood, test data is deterministic, and the feature can be exercised in its target test level.

**Exit:** acceptance criteria pass; no unresolved critical/high defect remains in the changed area; lint, typecheck, tests and build gates pass in CI; and affected docs are updated. Release-wide exit criteria are in the [roadmap](00-index-and-roadmap.md#4-detailed-milestones).

## 6. Test results log

Record release-level verification here or link the CI run from the changelog. Do not mark a requirement verified based only on a page rendering.

| Date / release | Scope     | Result  | Evidence                                     |
| -------------- | --------- | ------- | -------------------------------------------- |
| Pending        | M2 onward | Not run | Add CI run or review evidence when available |
