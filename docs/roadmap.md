# Test Management Platform (TMP) — Roadmap

**Status:** ready for implementation · **Version:** 2.0

Related documents: [requirements.md](requirements.md) · [architecture.md](architecture.md) · [database-design.md](database-design.md)

## 1. Milestones

Estimates assume about 10–12 hours per week and one vertical slice (API, UI, tests, docs) per milestone. Adjust after Milestone 1, which tells you your real pace. Each milestone is implemented, tested, reviewed and documented before the next one starts, and tests, OpenAPI documentation and doc updates are part of every milestone.

| Milestone                | Weeks | Delivers                                                                                                                                                                                                            | Exit criteria                                                                 |
| ------------------------ | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| M0 Foundation            | 1–1.5 | Workspaces, shared package, TypeScript, ESLint, Prettier, Prisma with local Postgres, env validation, health endpoints, Dockerfile skeleton, `ci.yml`                                                               | CI green; `/health/ready` works; clean-clone setup documented                 |
| M1 Authentication        | 2     | Register, login, refresh, logout, profile, password change, admin user management, auth middleware, rate limits; login, register and profile screens                                                                | Auth tests pass incl. reuse detection; system admin seed works                |
| M2 Projects and members  | 1.5–2 | Project CRUD and archive, membership, project roles, project context and permission middleware, shared permission map, matrix test harness                                                                          | Matrix test runs for all existing endpoints; cross-project access test passes |
| M3 Suites and test cases | 2.5–3 | Suite tree, cases with steps, versions, TC counter, optimistic concurrency, search, filter, sort, pagination; triggers migration                                                                                    | Version, concurrency and archive-rule tests pass                              |
| M4 Runs and results      | 2.5   | Runs, run cases pinned to versions, assignment, append-only results, retest, completion, history views                                                                                                              | Result, retest and completed-run tests pass; trigger tests pass               |
| M5 Defects               | 2     | Defect CRUD, assignment, transition table, resolution, comments, events, result links; defect screens                                                                                                               | Every transition covered by tests                                             |
| M6 Dashboard and reports | 1.5   | Metric queries from the [metrics definitions](requirements.md#34-metrics-definitions), run report, pass rate by run, dashboard UI                                                                                   | Metrics equal hand-computed fixtures; perf seed measured                      |
| M7 Hardening             | 1.5–2 | Remaining E2E journeys, security review against the [OWASP mapping](architecture.md#72-owasp-api-security-top-10-2023-mapping), performance tuning, OpenAPI completeness check, accessibility pass, README and docs | All Definition of Done items except deployment                                |
| M8 Deployment            | 1–1.5 | Production image, hosting, migrations, `deploy.yml`, demo seed, uptime check, screenshots or demo video                                                                                                             | Public demo works end to end from a fresh deploy                              |

Total: roughly 16–19 weeks.

**Cut list** (drop in this order if behind schedule): pass rate by run chart; case history timeline polish; run-case assignment UI; comment editing; admin user screen (keep the API).

**Never cut:** versioning, append-only results, RBAC, automated tests, CI, deployment.

## 2. Definition of done

The project is not complete merely because the pages render.

### Product

- [ ] All MVP requirements in [requirements.md](requirements.md#4-functional-requirements) meet their acceptance criteria.
- [ ] The permission matrix is enforced by the backend and verified by the matrix test.
- [ ] Versioning, append-only results and the defect transition table work as specified.
- [ ] Dashboard metrics match the definitions in [requirements.md](requirements.md#34-metrics-definitions).

### Quality and security

- [ ] The scenarios in [architecture.md](architecture.md#83-must-have-scenarios) are automated; the five end-to-end journeys pass in Playwright.
- [ ] CI is green on main with lint, types, unit, integration, E2E, build and audit.
- [ ] The OWASP mapping is reviewed; no known unresolved critical or high issue.
- [ ] No secrets in the repository or its history.
- [ ] Performance targets in [architecture.md](architecture.md#9-non-functional-requirements) are measured and recorded.

### Delivery

- [ ] Public deployment with demo accounts and seed data.
- [ ] Migrations documented and tested; rollback and restore procedure written.
- [ ] OpenAPI served at `/api/docs` and matches the code.
- [ ] README: overview, screenshots or video, architecture diagram, setup in under 10 minutes, demo accounts, test commands, known limitations.

## 3. Working agreement

- Build one milestone at a time; prefer a few working, tested features over many unfinished ones.
- Understand each concept before implementing it, and review any generated code rather than accepting it blindly.
- Keep the architecture appropriate for a single developer; avoid abstractions a module does not need.
- Update the docs in the same change whenever a decision or implementation detail changes, and record decisions in the [decision log](architecture.md#11-decision-log).

## 4. Next actions

1. Confirm or change the entries in the [decision log](architecture.md#11-decision-log).
2. Create the repository with this `docs/` folder.
3. Start Milestone 0, and get a green CI run before writing any feature code.
