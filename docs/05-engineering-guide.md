# Engineering Guide

Version 1.0 | 17 December 2026 | Status: Active

## 1. Delivery process

Work milestone by milestone and deliver vertical slices spanning API, UI, tests and documentation. Each milestone ends with its exit gate in the [roadmap](00-index-and-roadmap.md). Update this guide when the team workflow or supported environment changes.

## 2. Environment

The supported development baseline is Node.js 22 (see `.nvmrc`), npm, Docker and Git. PostgreSQL is run through the repository's Docker Compose setup for development and integration tests. Copy `.env.example` to `.env`, set a unique `JWT_ACCESS_SECRET`, and configure seed-admin values locally. Never commit secrets.

Use the repository README for the clean-clone setup and the architecture document for the complete [configuration reference](02-architecture.md#103-configuration).

## 3. Git workflow

Use short-lived feature or fix branches and keep `main` buildable. Make focused commits with clear intent. Changes to scope, technology or architecture should update the relevant decision record in [02-architecture.md](02-architecture.md#11-decision-log) and the changelog where appropriate.

## 4. Code conventions

- TypeScript strict mode; keep API and UI types explicit.
- Use the shared package for schemas, enums and permission definitions where behavior must agree across frontend and backend.
- Validate input at system boundaries and return the documented error format.
- Keep project scoping and authorization in the backend; frontend visibility is not an access control.
- Use transactions for multi-record domain changes and preserve immutable history.
- Keep comments focused on why; avoid abstractions without a current use case.

## 5. Dependency and documentation changes

Review the maintenance, security and bundle/runtime impact before adding a dependency. Update lockfiles and relevant architecture or operational docs in the same change. Keep API behavior documented through the generated OpenAPI reference rather than maintaining a duplicate endpoint catalog by hand.

When a domain rule, metric, permission, schema, configuration option or delivery decision changes, update its source-of-truth document and any affected traceability links.

## 6. Definition of done

### Product

- [ ] The acceptance criteria for the changed requirements are met.
- [ ] Backend authorization and project isolation are enforced and covered.
- [ ] Versioning, append-only results and defect transitions preserve their domain invariants.
- [ ] Dashboard metrics match the definitions in [01-charter-and-prd.md](01-charter-and-prd.md#34-metrics-definitions).

### Quality and security

- [ ] Relevant unit, integration, API and end-to-end checks pass.
- [ ] CI is green for lint, types, tests, build and dependency audit.
- [ ] Security controls and known limitations are reviewed in [02-architecture.md](02-architecture.md#7-security).
- [ ] No secrets or real user data are introduced.

### Delivery and documentation

- [ ] Database migrations and seed behavior are documented and repeatable.
- [ ] Generated OpenAPI documentation matches the implementation.
- [ ] The README and affected documents reflect the current state, not only the target design.
- [ ] Release notes are added to the changelog when a release is made.
