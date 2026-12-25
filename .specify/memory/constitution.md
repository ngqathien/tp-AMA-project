# TP-Project Constitution

## Core Principles

### I. One Source of Truth per Feature

Each feature has one original document: `specs/<NNN-feature>/spec.md`.

- **Before agreement**: Changes MUST be made in the original document. A new file MUST NOT be
  created for a revision, alternative or draft.
- **New feature**: A new feature MUST get its own new document in its own `specs/` directory.
- **Change request to an agreed feature**: The change MUST get a new file whose name references
  the existing feature. Once the change is agreed, the original document MUST be updated to the
  new behavior and the new file's name MUST be appended to it, both in the same edit.
- The original document MUST always describe the current agreed behavior in full. If it and a
  change request file disagree, the original wins and the mismatch MUST be fixed.

**Rationale**: Anyone can read one document to learn what a feature does today, and follow its
list of change requests to learn how it got there.

### II. Clean Architecture

The code MUST be separated into four layers, and source dependencies MUST point inward only:

1. **Domain**: business entities and rules. Depends on nothing else in the project.
2. **Application**: use cases, and the interfaces they need from the outside. Depends only on
   Domain.
3. **Adapters**: translation between use cases and the outside, such as request handlers and
   implementations of storage and AI interfaces. Depends on Application and Domain.
4. **Infrastructure**: frameworks, drivers, configuration and startup wiring. The outermost layer.

- Domain and Application MUST NOT import a framework, database, user interface or AI provider
  library.
- Business rules MUST live in Domain or Application, never in a request handler, screen or query.
- Domain and Application MUST be testable without a network, database or AI service.

**Rationale**: Business rules stay readable and testable, and outside tools can be replaced
without rewriting them.

### III. Arrange, Act, Assert

Every automated test case MUST follow the AAA pattern, in this order:

1. **Arrange**: set up the data, fakes and state the test needs.
2. **Act**: perform the one action being tested.
3. **Assert**: check the result of that action.

- The three phases MUST be separated by a blank line. A phase with nothing to do is left out.
- A test case MUST have one Act phase and MUST NOT act again after asserting. A second action to
  test MUST get its own test case. Earlier steps that only lead up to the action belong in Arrange.
- Reading state in order to check it is part of Assert.
- Act and Assert may share one statement only when the expected result is an error.
- When the same behavior is checked with several inputs, each input MUST be its own case, and each
  case MUST follow these rules.

**Rationale**: A reader can see at a glance what is being tested, and a failing test points to one
action.

## Architecture Constraints

- Every external service, including storage and the AI provider, MUST be reached through an
  interface owned by the Application layer.
- An interface MUST exist only where a layer boundary needs one. Extra layers or abstractions MUST
  be justified in the plan's Complexity Tracking section.
- Unused code, dead files and commented-out code MUST NOT be kept.

## Document Workflow

- **Agreement** means the project owner has explicitly approved the document. The spec's `Status`
  field MUST then change from `Draft` to `Agreed`, with the date. Silence, or moving on to another
  step, is not agreement.
- **Classification**: A request that alters the behavior of an agreed feature is a change request.
  A request for a separate capability is a new feature. If it is unclear which applies, the
  project owner MUST be asked before any file is created.
- **Change request files** MUST be stored in the feature's own directory and named
  `<NNN-feature>-cr-<NN>-<short-name>.md`, for example
  `specs/001-ai-answer-review/001-ai-answer-review-cr-01-email-alerts.md`. They MUST NOT get a new
  numbered feature directory.
- **Change request approval**: A new change request file starts as `Draft` and is itself revised in
  place. The original document is updated when the change request is agreed.
- **Change log**: The original document MUST list its change request files under a `Change Requests`
  heading at the end, each with its file name, date and a one-line summary.
- **Supporting files** that Spec Kit generates for a feature, such as `plan.md`, `tasks.md` and
  checklists, are not revisions of the spec and are allowed. They too MUST be updated in place.

## Governance

- This constitution takes precedence over other project practices and over default Spec Kit
  behavior where they conflict.
- **Amendments** require the project owner's approval and MUST be made in this file, with the
  version and date updated.
- **Versioning**: MAJOR for removing or redefining a principle, MINOR for adding a principle or
  section or materially expanding one, PATCH for clarifications and wording.
- **Compliance**: Every plan MUST pass a Constitution Check against every principle before work
  starts, and every code review MUST check layer dependencies, document updates and test
  structure. An exception MUST be recorded with its reason in the plan's Complexity Tracking section.

**Version**: 1.1.0 | **Ratified**: 2026-12-25 | **Last Amended**: 2026-12-25
