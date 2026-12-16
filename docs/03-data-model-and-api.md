# Data Model, API and Persistence Design

Version 1.0 | 17 December 2026 | Status: Active

Related documents: [01-charter-and-prd.md](01-charter-and-prd.md) · [02-architecture.md](02-architecture.md) · [00-index-and-roadmap.md](00-index-and-roadmap.md)

PostgreSQL is the primary database, accessed through Prisma. The business rules behind this model (versioning, append-only results, defect workflow, archival policy) are defined in [01-charter-and-prd.md](01-charter-and-prd.md#3-domain-rules). The live endpoint contract is generated from the code and served at `/api/docs`; this document records data and integration constraints rather than duplicating generated schemas.

## 1. Relationships

```text
Project 1─* ProjectMember *─1 User
Project 1─* TestSuite            (self-reference: parent 1─* children)
TestSuite 1─* TestCase
TestCase 1─* TestCaseVersion 1─* TestStep
TestCase 1─0..1 TestCaseVersion   (current version pointer)
Project 1─* TestRun 1─* TestRunCase *─1 TestCase
TestRunCase *─1 TestCaseVersion   (pinned version)
TestRunCase 1─* TestResult        (append-only)
Project 1─* Defect 1─* DefectComment
Defect 1─* DefectEvent
Defect *─* TestResult             (through DefectTestResult)
User 1─* RefreshToken
```

Planned for v1.1 and therefore not in the MVP schema: `Attachment` and `AuditLog`.

| Entity           | Responsibility                                                                 |
| ---------------- | ------------------------------------------------------------------------------ |
| User             | Account, system role, active flag                                              |
| RefreshToken     | Hashed refresh tokens grouped in families for rotation and reuse detection     |
| Project          | Software project; holds the counters for TC and BUG numbers                    |
| ProjectMember    | Membership and project role                                                    |
| TestSuite        | Tree of suites                                                                 |
| TestCase         | Stable identity of a test case (number, suite, archived flag, current version) |
| TestCaseVersion  | Immutable content snapshot                                                     |
| TestStep         | Ordered steps belonging to a version                                           |
| TestRun          | Execution session with status, environment and build                           |
| TestRunCase      | A case in a run, pinned to a version, with its current status                  |
| TestResult       | Append-only execution result                                                   |
| Defect           | Reported issue with status, severity and resolution                            |
| DefectTestResult | Many-to-many link between defects and failed or blocked results                |
| DefectComment    | Discussion on a defect                                                         |
| DefectEvent      | Append-only defect history                                                     |

## 2. Prisma schema (reference)

Back-relation fields on `User` are omitted for brevity. `prisma format` adds them automatically. Treat this as the starting point for Milestone 0 and adjust while implementing.

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum SystemRole { ADMIN USER }
enum ProjectRole { ADMIN QA DEVELOPER }
enum Priority { LOW MEDIUM HIGH CRITICAL }
enum TestType { FUNCTIONAL REGRESSION SMOKE INTEGRATION SECURITY PERFORMANCE OTHER }
enum RunStatus { PLANNED IN_PROGRESS COMPLETED }
enum ExecutionStatus { NOT_RUN PASSED FAILED BLOCKED }
enum ResultStatus { PASSED FAILED BLOCKED }
enum Severity { MINOR MAJOR CRITICAL BLOCKER }
enum DefectStatus { OPEN IN_PROGRESS RESOLVED CLOSED REOPENED }
enum DefectResolution { FIXED DUPLICATE WONT_FIX CANNOT_REPRODUCE BY_DESIGN }
enum DefectEventType { CREATED STATUS_CHANGED ASSIGNED FIELD_UPDATED RESULT_LINKED RESULT_UNLINKED }

model User {
  id           String     @id @default(uuid()) @db.Uuid
  email        String     @unique
  name         String
  passwordHash String
  systemRole   SystemRole @default(USER)
  isActive     Boolean    @default(true)
  createdAt    DateTime   @default(now())
  updatedAt    DateTime   @updatedAt
}

model RefreshToken {
  id           String    @id @default(uuid()) @db.Uuid
  userId       String    @db.Uuid
  user         User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  familyId     String    @db.Uuid
  tokenHash    String    @unique
  expiresAt    DateTime
  revokedAt    DateTime?
  replacedById String?   @db.Uuid
  createdAt    DateTime  @default(now())

  @@index([userId])
  @@index([familyId])
}

model Project {
  id          String    @id @default(uuid()) @db.Uuid
  name        String
  description String?
  archivedAt  DateTime?
  testCaseSeq Int       @default(0)
  defectSeq   Int       @default(0)
  createdById String    @db.Uuid
  createdBy   User      @relation("ProjectCreator", fields: [createdById], references: [id])
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt
  members     ProjectMember[]
  suites      TestSuite[]
  testCases   TestCase[]
  runs        TestRun[]
  defects     Defect[]
}

model ProjectMember {
  id        String      @id @default(uuid()) @db.Uuid
  projectId String      @db.Uuid
  project   Project     @relation(fields: [projectId], references: [id])
  userId    String      @db.Uuid
  user      User        @relation(fields: [userId], references: [id])
  role      ProjectRole
  createdAt DateTime    @default(now())

  @@unique([projectId, userId])
  @@index([userId])
}

model TestSuite {
  id          String      @id @default(uuid()) @db.Uuid
  projectId   String      @db.Uuid
  project     Project     @relation(fields: [projectId], references: [id])
  parentId    String?     @db.Uuid
  parent      TestSuite?  @relation("SuiteTree", fields: [parentId], references: [id])
  children    TestSuite[] @relation("SuiteTree")
  name        String
  description String?
  position    Int         @default(0)
  archivedAt  DateTime?
  createdAt   DateTime    @default(now())
  updatedAt   DateTime    @updatedAt
  testCases   TestCase[]

  @@index([projectId, parentId])
}

model TestCase {
  id               String            @id @default(uuid()) @db.Uuid
  projectId        String            @db.Uuid
  project          Project           @relation(fields: [projectId], references: [id])
  suiteId          String            @db.Uuid
  suite            TestSuite         @relation(fields: [suiteId], references: [id])
  number           Int
  currentVersionId String?           @unique @db.Uuid
  currentVersion   TestCaseVersion?  @relation("CurrentVersion", fields: [currentVersionId], references: [id])
  versions         TestCaseVersion[] @relation("CaseVersions")
  archivedAt       DateTime?
  createdById      String            @db.Uuid
  createdBy        User              @relation("CaseCreator", fields: [createdById], references: [id])
  createdAt        DateTime          @default(now())
  updatedAt        DateTime          @updatedAt
  runCases         TestRunCase[]

  @@unique([projectId, number])
  @@index([projectId, suiteId])
  @@index([projectId, archivedAt])
}

model TestCaseVersion {
  id             String     @id @default(uuid()) @db.Uuid
  testCaseId     String     @db.Uuid
  testCase       TestCase   @relation("CaseVersions", fields: [testCaseId], references: [id])
  currentFor     TestCase?  @relation("CurrentVersion")
  versionNumber  Int
  title          String
  description    String?
  preconditions  String?
  expectedResult String
  priority       Priority
  type           TestType
  createdById    String     @db.Uuid
  createdBy      User       @relation("VersionAuthor", fields: [createdById], references: [id])
  createdAt      DateTime   @default(now())
  steps          TestStep[]
  runCases       TestRunCase[]

  @@unique([testCaseId, versionNumber])
}

model TestStep {
  id             String          @id @default(uuid()) @db.Uuid
  versionId      String          @db.Uuid
  version        TestCaseVersion @relation(fields: [versionId], references: [id])
  stepOrder      Int
  action         String
  expectedResult String?

  @@unique([versionId, stepOrder])
}

model TestRun {
  id           String     @id @default(uuid()) @db.Uuid
  projectId    String     @db.Uuid
  project      Project    @relation(fields: [projectId], references: [id])
  name         String
  description  String?
  environment  String?
  buildVersion String?
  status       RunStatus  @default(PLANNED)
  createdById  String     @db.Uuid
  createdBy    User       @relation("RunCreator", fields: [createdById], references: [id])
  startedAt    DateTime?
  completedAt  DateTime?
  createdAt    DateTime   @default(now())
  updatedAt    DateTime   @updatedAt
  runCases     TestRunCase[]

  @@index([projectId, status])
  @@index([projectId, createdAt])
}

model TestRunCase {
  id                String          @id @default(uuid()) @db.Uuid
  testRunId         String          @db.Uuid
  testRun           TestRun         @relation(fields: [testRunId], references: [id])
  testCaseId        String          @db.Uuid
  testCase          TestCase        @relation(fields: [testCaseId], references: [id])
  testCaseVersionId String          @db.Uuid
  testCaseVersion   TestCaseVersion @relation(fields: [testCaseVersionId], references: [id])
  assigneeId        String?         @db.Uuid
  assignee          User?           @relation("RunCaseAssignee", fields: [assigneeId], references: [id])
  currentStatus     ExecutionStatus @default(NOT_RUN)
  lastExecutedAt    DateTime?
  results           TestResult[]

  @@unique([testRunId, testCaseId])
  @@index([testRunId, currentStatus])
  @@index([testCaseId])
}

model TestResult {
  id            String       @id @default(uuid()) @db.Uuid
  testRunCaseId String       @db.Uuid
  testRunCase   TestRunCase  @relation(fields: [testRunCaseId], references: [id])
  status        ResultStatus
  actualResult  String?
  notes         String?
  executedById  String       @db.Uuid
  executedBy    User         @relation("ResultExecutor", fields: [executedById], references: [id])
  executedAt    DateTime     @default(now())
  defects       DefectTestResult[]

  @@index([testRunCaseId, executedAt])
}

model Defect {
  id               String             @id @default(uuid()) @db.Uuid
  projectId        String             @db.Uuid
  project          Project            @relation(fields: [projectId], references: [id])
  number           Int
  title            String
  description      String
  stepsToReproduce String?
  severity         Severity
  priority         Priority
  status           DefectStatus       @default(OPEN)
  resolution       DefectResolution?
  resolutionNote   String?
  reporterId       String             @db.Uuid
  reporter         User               @relation("DefectReporter", fields: [reporterId], references: [id])
  assigneeId       String?            @db.Uuid
  assignee         User?              @relation("DefectAssignee", fields: [assigneeId], references: [id])
  createdAt        DateTime           @default(now())
  updatedAt        DateTime           @updatedAt
  resolvedAt       DateTime?
  closedAt         DateTime?
  results          DefectTestResult[]
  comments         DefectComment[]
  events           DefectEvent[]

  @@unique([projectId, number])
  @@index([projectId, status])
  @@index([assigneeId, status])
}

model DefectTestResult {
  defectId     String     @db.Uuid
  defect       Defect     @relation(fields: [defectId], references: [id])
  testResultId String     @db.Uuid
  testResult   TestResult @relation(fields: [testResultId], references: [id])
  linkedById   String     @db.Uuid
  linkedBy     User       @relation("DefectLinker", fields: [linkedById], references: [id])
  linkedAt     DateTime   @default(now())

  @@id([defectId, testResultId])
  @@index([testResultId])
}

model DefectComment {
  id        String    @id @default(uuid()) @db.Uuid
  defectId  String    @db.Uuid
  defect    Defect    @relation(fields: [defectId], references: [id])
  authorId  String    @db.Uuid
  author    User      @relation("CommentAuthor", fields: [authorId], references: [id])
  body      String
  createdAt DateTime  @default(now())
  editedAt  DateTime?

  @@index([defectId, createdAt])
}

model DefectEvent {
  id         String          @id @default(uuid()) @db.Uuid
  defectId   String          @db.Uuid
  defect     Defect          @relation(fields: [defectId], references: [id])
  actorId    String          @db.Uuid
  actor      User            @relation("EventActor", fields: [actorId], references: [id])
  type       DefectEventType
  fromStatus DefectStatus?
  toStatus   DefectStatus?
  data       Json?
  createdAt  DateTime        @default(now())

  @@index([defectId, createdAt])
}
```

## 3. Integrity rules beyond the Prisma schema

Add these in a hand-edited migration (`prisma migrate dev --create-only`, then edit the SQL):

```sql
-- Make history tables append-only at the database level
CREATE OR REPLACE FUNCTION forbid_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION '% on % is not allowed (append-only)', TG_OP, TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER test_result_append_only BEFORE UPDATE OR DELETE ON "TestResult"
  FOR EACH ROW EXECUTE FUNCTION forbid_mutation();
CREATE TRIGGER test_case_version_append_only BEFORE UPDATE OR DELETE ON "TestCaseVersion"
  FOR EACH ROW EXECUTE FUNCTION forbid_mutation();
CREATE TRIGGER test_step_append_only BEFORE UPDATE OR DELETE ON "TestStep"
  FOR EACH ROW EXECUTE FUNCTION forbid_mutation();
```

Note: `TestCase.currentVersionId` is an update on `TestCase`, not on the version, so edits still work. Test cleanup uses `TRUNCATE`, which does not fire row-level triggers.

Other rules enforced in the service layer (cannot be expressed in Prisma): result links must stay within one project; suite depth and cycle checks; sibling suite name uniqueness among active suites; at least one project ADMIN per project; assignee must be a member; archived-project write block.

Referential integrity: foreign keys use Prisma’s default restrictive behaviour for domain data, because nothing in the domain is hard-deleted (see the [archival policy](01-charter-and-prd.md#35-suites-identifiers-and-archival-policy)). The only real deletes are `ProjectMember` rows and, through cascade, refresh tokens.

## 4. Transactions

| Operation              | Steps in one transaction                                                                                                                                |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Create test case       | Increment `testCaseSeq`, insert case, version 1 and steps, set `currentVersionId`                                                                       |
| Edit test case         | Verify `baseVersion`, insert version N+1 and steps, update `currentVersionId`                                                                           |
| Create run             | Insert run; for each selected active case insert a run case pinned to its current version                                                               |
| Record result          | Check run not completed, insert result, update run case `currentStatus` and `lastExecutedAt`, set run to In Progress with `startedAt` if it was Planned |
| Create defect          | Increment `defectSeq`, insert defect, insert CREATED event, optional links                                                                              |
| Defect transition      | Update where status equals expected status, insert event, set resolved or closed timestamps                                                             |
| Refresh token rotation | Mark old token revoked and replaced, insert new token; on reuse revoke the family                                                                       |
| Remove member          | Delete membership, clear their assignments, guard last admin                                                                                            |

Prisma’s `{ increment: 1 }` on the project counter is atomic and holds a row lock until the transaction ends, so two concurrent creators cannot receive the same number.

## 5. Dashboard query

The project dashboard needs the latest result per test case, a good use of PostgreSQL `DISTINCT ON` through `$queryRaw` (tagged template only, never string concatenation):

```sql
SELECT status, COUNT(*) AS total FROM (
  SELECT DISTINCT ON (rc."testCaseId") r."status"
  FROM "TestResult" r
  JOIN "TestRunCase" rc ON rc."id" = r."testRunCaseId"
  JOIN "TestRun" tr ON tr."id" = rc."testRunId"
  JOIN "TestCase" tc ON tc."id" = rc."testCaseId"
  WHERE tr."projectId" = $1 AND tc."archivedAt" IS NULL
  ORDER BY rc."testCaseId", r."executedAt" DESC
) latest
GROUP BY status;
```

Not run = total active cases minus the sum of these counts. Verify the plan with `EXPLAIN ANALYZE` against the performance seed data. Add a trigram index for test case search only if measurements show it is needed. The metric definitions are in [01-charter-and-prd.md](01-charter-and-prd.md#34-metrics-definitions).

## 6. Seed data

- `seed.ts` creates the system admin from environment variables.
- A `demo` seed creates the project ‘E-Commerce Demo’, three users (admin, QA, developer) with documented demo passwords, suites, about 30 cases with versions, two completed runs with mixed results, and defects in different states.
- A separate `perf` seed generates 10,000 cases and 50,000 results for performance measurement (targets in [02-architecture.md](02-architecture.md#9-non-functional-requirements)).
