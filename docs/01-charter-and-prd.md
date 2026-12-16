# Charter, Product Requirements Document and Glossary

Version 1.0 | 17 December 2026 | Status: Active

Related documents: [02-architecture.md](02-architecture.md) · [03-data-model-and-api.md](03-data-model-and-api.md) · [00-index-and-roadmap.md](00-index-and-roadmap.md)

## Project charter

**Vision.** Give software teams one place to define test cases, execute them, record outcomes and track defects, with a trustworthy history from planned test content to observed result.

**Purpose.** Build a focused full-stack portfolio project that demonstrates product modeling, secure API design, relational data integrity, frontend workflows, automated testing and delivery practices.

**Success criteria.**

1. A user can manage a project testing cycle from case authoring through runs, results and defects.
2. Every result remains traceable to the exact test-case version that was executed.
3. Project data is isolated by backend-enforced membership and role permissions.
4. A new developer can run the application using the repository README and local development dependencies.
5. The documents listed in [00-index-and-roadmap.md](00-index-and-roadmap.md) describe the current product and its delivery state.

**Stakeholders.** The author is product owner, developer and reviewer. QA practitioners and engineering teams are the intended users; engineers and recruiters are secondary readers of the portfolio.

**Constraints.** Solo-developed, milestone-based portfolio project. The MVP favors a modular monolith and a local Docker-based development environment. It is not intended to replace a team's production test-management or defect-tracking controls without further operational and security work.

## Product Requirements Document (PRD)

This document defines **what** TMP does: scope, roles, domain rules and functional requirements. How it is built is in [02-architecture.md](02-architecture.md); the data model is in [03-data-model-and-api.md](03-data-model-and-api.md).

## 1. Product overview and scope

### 1.1 Purpose

TMP is a web application where QA testers, developers and project admins run the whole testing cycle in one place: plan test cases, execute them in test runs, record results, log defects and watch progress on a dashboard.

The design promise that makes TMP more than a CRUD app: **every result is traceable to the exact test case content that was executed, and history is never rewritten.**

### 1.2 Release scope

| Release      | Contents                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **MVP v1.0** | Register, login, logout, refresh, profile and password change. Admin user management. Projects, members, project roles, archive. Hierarchical suites (depth up to 3). Test cases with ordered steps and immutable versions; search, filter, sort, pagination. Test runs with assignment, append-only results and retest history. Defects with lifecycle, assignment, comments, history and links to failed results. Dashboard and run report. OpenAPI docs, automated tests, CI, deployed demo with seed data. |
| **v1.1**     | Evidence attachments (object storage), CSV export, audit log and viewer, pass-rate-over-time charts, password reset by email, diff view between test case versions.                                                                                                                                                                                                                                                                                                                                            |
| **v2.0**     | AI-assisted test case generation (suggestions only), CSV import, email notifications, WebSocket updates, PDF reports, external integrations.                                                                                                                                                                                                                                                                                                                                                                   |

### 1.3 Explicitly out of scope for the MVP

Password reset and email verification; SSO/OAuth; file attachments; audit log viewer; CSV import and export; notifications; real-time updates; requirement traceability; custom fields; bulk operations other than ‘add cases to run’; internationalisation; rich text (descriptions are plain text); reopening a completed run.

## 2. Roles and permissions

### 2.1 Two levels of role

- **System role** (on the user): `ADMIN` or `USER`. System admins manage user accounts and are treated as project `ADMIN` in every project. Every self-registered user is `USER`. The first system admin is created by a seed script from environment variables.
- **Project role** (on the membership): `ADMIN`, `QA` or `DEVELOPER`. One role per member per project.

Any authenticated user can create a project and becomes its project `ADMIN`.

### 2.2 Project permission matrix

| Capability                                                     | ADMIN |     QA      |  DEVELOPER  |
| -------------------------------------------------------------- | :---: | :---------: | :---------: |
| View project, suites, cases, runs, results, defects, dashboard |   ✓   |      ✓      |      ✓      |
| Edit project settings, archive or unarchive project            |   ✓   |      –      |      –      |
| Add or remove members, change member roles                     |   ✓   |      –      |      –      |
| Create, edit, move and archive suites and test cases           |   ✓   |      ✓      |      –      |
| Create runs, add and assign run cases, complete a run          |   ✓   |      ✓      |      –      |
| Record test results                                            |   ✓   |      ✓      |      –      |
| Create defects, link or unlink failed results                  |   ✓   |      ✓      |      –      |
| Edit defect details (title, description, severity, priority)   |   ✓   |      ✓      |      –      |
| Assign a defect                                                |   ✓   |      ✓      |  self only  |
| Start or resolve a defect                                      |   ✓   | if assignee | if assignee |
| Close or reopen a defect (verification)                        |   ✓   |      ✓      |      –      |
| Comment on defects; edit own comments                          |   ✓   |      ✓      |      ✓      |

System-level: only a system `ADMIN` can list users, deactivate users and change system roles.

### 2.3 Authorization rules

1. The backend enforces every permission. The frontend uses the same permission map only to hide or disable controls.
2. A user who is not a member of a project gets **404**, not 403, for anything inside it, so project existence is not leaked.
3. An archived project is read-only for everyone; only a project `ADMIN` can unarchive it.
4. The last `ADMIN` of a project cannot be removed or demoted.
5. A deactivated user cannot log in; their refresh tokens are revoked; their history stays.

## 3. Domain rules

### 3.1 Test cases and versioning

- A **TestCase** is a stable identity: project, suite, number (TC-n), archived flag.
- A **TestCaseVersion** is an immutable snapshot of the content: title, description, preconditions, priority, type, expected result and ordered steps.
- Editing content creates a new version (1, 2, 3 …). Old versions are never modified. Moving a case to another suite, or archiving it, changes the identity only and creates no version.
- When a case is added to a run, the run case stores the **version that was current at that moment**. A result therefore always shows the exact steps that were executed.
- Optimistic concurrency: an edit request carries `baseVersion`. If it is not the current version the API returns 409 `VERSION_CONFLICT`.
- Search covers the title and description of the current version. Filters: suite, priority, type, archived. Sorts: number, title, priority, updated date.

### 3.2 Test runs and results

- A **run** has a name, description, environment (free text, for example Staging), build or version label and a status.
- Run status: `PLANNED` → `IN_PROGRESS` (automatic on the first result) → `COMPLETED` (explicit, by ADMIN or QA). A completed run is read-only. To retest, create a new run.
- A **run case** links a run to a test case and its pinned version. It is unique per run and case, and only active cases can be added. Cases can be added while the run is not completed. A run case with results cannot be removed.
- A run case can be assigned to a QA or ADMIN member (optional).
- A **result** has a status (`PASSED`, `FAILED`, `BLOCKED`), actual result, notes, executor and timestamp. `FAILED` requires an actual result.
- Results are **append-only**: there is no edit or delete. A mistake is corrected by recording a new result.
- A run case may have many results (retest inside the same run). Its `currentStatus` is the status of the latest result and is updated in the same transaction. With no result it is `NOT_RUN`.
- Execution history of a case across all runs is available as a timeline.

### 3.3 Defects

**Fields:** number (BUG-n), title, description, steps to reproduce, severity (Minor, Major, Critical, Blocker), priority (Low, Medium, High, Critical), status, resolution, resolution note, reporter, assignee, timestamps.

**Statuses:** `OPEN`, `IN_PROGRESS`, `RESOLVED`, `CLOSED`, `REOPENED`. ‘Assigned’ is not a status; it is the assignee field.

**Resolution values** (required to move to Resolved): `FIXED`, `DUPLICATE`, `WONT_FIX`, `CANNOT_REPRODUCE`, `BY_DESIGN`.

**Transition table**

| From              | To          | Who             | Conditions                            |
| ----------------- | ----------- | --------------- | ------------------------------------- |
| OPEN              | IN_PROGRESS | Assignee, ADMIN | Defect must have an assignee          |
| OPEN, IN_PROGRESS | RESOLVED    | Assignee, ADMIN | Resolution required                   |
| RESOLVED          | CLOSED      | QA, ADMIN       | Fix verified (or resolution accepted) |
| RESOLVED          | REOPENED    | QA, ADMIN       | Comment required                      |
| CLOSED            | REOPENED    | QA, ADMIN       | Comment required                      |
| REOPENED          | IN_PROGRESS | Assignee, ADMIN | –                                     |

Any other transition returns 409 `INVALID_TRANSITION`. Each transition runs in a transaction with a guard on the current status, so two simultaneous changes cannot both succeed.

**Links to results:** a defect links to zero or more results (many-to-many). A linked result must be `FAILED` or `BLOCKED` and belong to the same project. ‘Create defect from failed result’ pre-fills the form and creates the link.

**History:** every create, status change, assignment, field edit and link change writes a `DefectEvent`. Comments are separate and can be edited only by their author.

### 3.4 Metrics definitions

| Metric                  | Definition                                                                                                                                   |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Total test cases        | Active (not archived) test cases in the project                                                                                              |
| Executed                | Active test cases whose latest result is Passed, Failed or Blocked                                                                           |
| Passed, Failed, Blocked | Active test cases whose latest result has that status                                                                                        |
| Not run                 | Total test cases − Executed                                                                                                                  |
| **Pass rate**           | Passed ÷ (Passed + Failed) × 100. Shown as — when the denominator is 0. Blocked is excluded because a blocked test was not actually verified |
| Execution coverage      | Executed ÷ Total test cases × 100                                                                                                            |
| Open defects            | Defects in Open, In Progress or Reopened                                                                                                     |
| Awaiting verification   | Defects in Resolved                                                                                                                          |
| Defects by severity     | Open defects grouped by severity                                                                                                             |
| Pass rate by run        | Pass rate of each of the last 10 completed runs, using that run’s own run cases                                                              |

‘Latest result’ on the project dashboard means the most recent result (by execution time) of that test case across all runs in the project. A run report is scoped to the run’s own run cases, and its completion is executed ÷ run cases.

### 3.5 Suites, identifiers and archival policy

- Suites form a tree through `parentId`, maximum depth 3. Sibling names must be unique among active suites (enforced in the service). A suite cannot be moved into its own descendant.
- Human-readable keys: `TC-n` for test cases and `BUG-n` for defects. The number comes from a counter on the project, incremented inside the same transaction that creates the record, so concurrent creates never collide. Internal IDs are UUIDs.
- Nothing in the domain is hard-deleted.

| Entity                           | Policy                                                                                                                            |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Project                          | Archive makes it read-only. No delete.                                                                                            |
| Suite                            | Archive is blocked (409 `SUITE_NOT_EMPTY`) while it has active child suites or active cases. Unarchive requires an active parent. |
| Test case                        | Archive hides it, excludes it from new runs and from active totals; history stays. Unarchive requires an active suite.            |
| Run                              | No delete or archive in the MVP. Completed runs are read-only.                                                                    |
| Results, versions, defect events | Never changed or deleted.                                                                                                         |
| User                             | Deactivate only.                                                                                                                  |
| Member                           | Removing a member deletes only the membership row; their defect and run-case assignments become unassigned; history is kept.      |
| Defect                           | No delete. `CLOSED` is the end state (it can be reopened).                                                                        |

## 4. Functional requirements

| ID      | Requirement                | Acceptance criteria                                                                                                                                                                   |
| ------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AUTH-01 | Register                   | Email (normalised to lowercase), name, password 10–128 chars. 201 on success, 409 on duplicate email. New user has system role USER. Can be disabled with `ALLOW_REGISTRATION=false`. |
| AUTH-02 | Login                      | Valid credentials return an access token and set the refresh cookie. Wrong password, unknown email and inactive account all return the same 401 message. Rate limited.                |
| AUTH-03 | Refresh                    | Returns a new access token and rotates the refresh token. Reusing an already-rotated token revokes the whole token family and returns 401.                                            |
| AUTH-04 | Logout                     | Revokes the token family and clears the cookie.                                                                                                                                       |
| AUTH-05 | Profile and password       | Get and update own profile. Changing the password needs the current password and revokes all refresh tokens.                                                                          |
| USR-01  | Admin user management      | System ADMIN can list, search, deactivate users and change system roles. The last system ADMIN cannot be demoted or deactivated.                                                      |
| PRJ-01  | Create project             | Name required; creator becomes project ADMIN.                                                                                                                                         |
| PRJ-02  | List projects              | Returns only projects the user belongs to (system ADMIN sees all), with the user’s role.                                                                                              |
| PRJ-03  | Update, archive, unarchive | Project ADMIN only. Archived project rejects writes with 409 `PROJECT_ARCHIVED`.                                                                                                      |
| PRJ-04  | Manage members             | Add an existing active user by email with a role; change role; remove. Last-admin guard applies.                                                                                      |
| SUI-01  | Suite tree                 | Create, rename, describe, reorder and list as a tree. Depth ≤ 3.                                                                                                                      |
| SUI-02  | Move and archive suite     | Cannot move into own descendant. Archive follows 3.5.                                                                                                                                 |
| CAS-01  | Create test case           | Requires suite, title, expected result, priority, type and 1+ ordered steps. Gets the next TC number. Creates version 1.                                                              |
| CAS-02  | Edit test case             | Creates a new version. Stale `baseVersion` returns 409.                                                                                                                               |
| CAS-03  | Version history            | Lists all versions with author and date; each version is viewable.                                                                                                                    |
| CAS-04  | List, search, filter, sort | Paginated (default 20, max 100). Filters and sorts as in 3.1.                                                                                                                         |
| CAS-05  | Move and archive case      | Follows 3.5; no new version is created.                                                                                                                                               |
| RUN-01  | Create run                 | Name plus a set of active cases; each run case pins the current version.                                                                                                              |
| RUN-02  | Add and assign cases       | Add while run is not completed; assign to a QA or ADMIN member.                                                                                                                       |
| RUN-03  | Complete run               | ADMIN or QA; afterwards no results can be added (409 `RUN_COMPLETED`).                                                                                                                |
| RES-01  | Record result              | Creates a result, updates the run case status and moves the run to In Progress, all in one transaction.                                                                               |
| RES-02  | Retest                     | Another result on the same run case is allowed; the earlier result remains visible.                                                                                                   |
| RES-03  | Execution history          | Timeline per test case across runs, and per run case.                                                                                                                                 |
| DEF-01  | Create defect              | Title, description, severity, priority required. Optional result link and assignee.                                                                                                   |
| DEF-02  | Link results               | Only Failed or Blocked results of the same project.                                                                                                                                   |
| DEF-03  | Assign                     | Per the permission matrix; assignee must be a project member.                                                                                                                         |
| DEF-04  | Status transitions         | Exactly the table in 3.3.                                                                                                                                                             |
| DEF-05  | Comments                   | Any member can comment; only the author edits own comment.                                                                                                                            |
| DEF-06  | Defect timeline            | Events and comments in chronological order.                                                                                                                                           |
| DEF-07  | List defects               | Filter by status, severity, assignee, reporter; sort; paginate.                                                                                                                       |
| DSH-01  | Project dashboard          | Shows every metric in 3.4 using those exact definitions.                                                                                                                              |
| DSH-02  | Run report                 | Counts by status, pass rate, completion and the failed cases with linked defects.                                                                                                     |
| DSH-03  | Pass rate by run           | Last 10 completed runs.                                                                                                                                                               |
| UI-01   | Role-aware UI              | Controls the user cannot use are hidden or disabled using the shared permission map.                                                                                                  |
| UI-02   | Resilient UI               | Every list and page has loading, empty and error states; forms show field-level errors.                                                                                               |
| UI-03   | Layout                     | Desktop first; usable on a tablet.                                                                                                                                                    |

## 5. Later releases

### 5.1 v1.1 backlog

Evidence attachments (S3-compatible object storage behind a storage interface), CSV export of runs and defects, audit log with viewer, pass rate over time, password reset by email, test case version diff.

### 5.2 v2.0 and AI integration

The standalone AI Test Case Generator stays separate during the MVP. In v2.0 the backend calls it through a narrow interface: the tester submits a requirement, the generator returns suggested cases, the tester reviews and edits them, and only approved suggestions are saved as normal test cases (version 1). Generated output is never counted as verified coverage until a human approves it.

## Glossary

| Term              | Meaning                                                                                                   |
| ----------------- | --------------------------------------------------------------------------------------------------------- |
| Project member    | User with an explicit membership and project role; system admins are treated as project admins by policy. |
| Test case         | Stable identity for a test, independent of its editable content versions.                                 |
| Test case version | Immutable snapshot of test content. A run case pins one version.                                          |
| Test run          | A planned or active execution containing selected test cases.                                             |
| Run case          | A test case's inclusion in one run, pinned to a test case version.                                        |
| Result            | Append-only execution outcome (Passed, Failed or Blocked) recorded for a run case.                        |
| Retest            | A new result for an existing run case; earlier outcomes remain in history.                                |
| Defect event      | Immutable record of a meaningful defect change, such as a transition or assignment.                       |
| RBAC              | Role-based access control; TMP applies system and project roles.                                          |
