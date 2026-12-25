# Change Request CR-01: Fill Policies from a File

**Changes feature**: [001-ai-answer-review](spec.md)

**Feature Branch**: `001-ai-answer-review`

**Created**: 2026-12-25

**Status**: Agreed (2026-12-25)

**Input**: User description: "The manager can manage the company policy also. We can read files but dont upload it to any file providers"

## What Changes in the Original

Managers can already add, edit, delete and list policies (original FR-021). This change adds one thing: filling a policy's text from a file instead of typing it. The original was updated when this change request was agreed.

| Part of the original | Now | After this change |
|----------------------|-----|-------------------|
| Assumption "Entries are plain text typed into the app" | File uploads are out of scope | Text can be typed or read from a file. Website imports and syncing stay out of scope |
| User Story 7 | Entries are typed | Adds the scenarios below |
| Functional requirements | End at FR-041 | Adds FR-042 to FR-048 |
| Success criteria | End at SC-013 | Adds SC-014 to SC-016 |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Create or update a policy from a file (Priority: P1)

A manager picks a policy file from their computer. The system reads the text and places it in the normal entry form. The manager checks it, corrects it if needed, and saves it. The file itself is not kept or passed to any other service.

**Why this priority**: Company policies usually exist as documents already, and retyping them is slow and causes mistakes.

**Independent Test**: Read a leave policy from a PDF, check the text and save it. Confirm that a member's question about it is auto-answered, and that no copy of the file exists in the system or with any outside service.

**Acceptance Scenarios**:

1. **Given** a manager is adding an entry, **When** they choose a supported file, **Then** its text appears in the form for checking, and nothing is saved yet.
2. **Given** the text is in the form, **When** the manager corrects it, sets the title and type, and saves, **Then** the entry behaves exactly like a typed one.
3. **Given** an existing policy, **When** the manager edits it and chooses a newer file, **Then** the form shows the new text, and the current policy stays in use until they save.
4. **Given** the text is in the form, **When** the manager cancels, **Then** neither the text nor the file is kept.
5. **Given** a member, **When** they try to read a file into the knowledge base, **Then** access is denied.

### Edge Cases

- **File type is not supported, or the file is over the size limit**: It is refused with a message that gives the supported types and the limit.
- **File has no readable text** (for example, a scanned document): The manager is told that no text was found and can type it instead.
- **File is damaged or password-protected**: The manager is told that it cannot be read. Nothing already in the form is lost.
- **File contains images, tables or complex layout**: Only the text is read. The manager is reminded to check it before saving.
- **File contains hidden text or instructions aimed at the AI**: All the text that was read is shown to the manager. Once saved, it has the same protections as any other entry (original FR-030 to FR-032).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-042**: Managers MUST be able to fill the text of a new or existing entry from one file at a time, chosen from their computer.
- **FR-043**: System MUST support PDF, Word (.docx), plain text and Markdown files of up to 10 MB each.
- **FR-044**: System MUST show the manager all the text it read, let them edit it, and add it to the knowledge base only when they save.
- **FR-045**: System MUST read files entirely within the application. It MUST NOT send a file to any outside service, including file storage, document conversion and AI services.
- **FR-046**: System MUST NOT keep the file after its text has been read or the attempt has failed. Only the saved text is kept.
- **FR-047**: System MUST explain why a file cannot be used, and keep anything the manager has already entered.
- **FR-048**: System MUST allow only managers to read files into the knowledge base.

### Key Entities

- **Knowledge Base Entry**: No change. It holds the saved text, however that text was entered.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-014**: A manager can turn a 10-page text document into a saved policy in under 3 minutes, including checking it.
- **SC-015**: On a test set of at least 10 supported text documents, at least 95% of the words appear correctly in the form.
- **SC-016**: In testing, no file is sent to an outside service, and no copy of a file remains in the system after reading, whether it succeeds or fails.

## Assumptions

- **"File providers" means any outside service that stores or processes files**: Examples are cloud storage, online document converters and an AI provider's file upload.
- **The limit applies to the file, not the policy text**: As already agreed, relevant passages of saved policies may be sent to the AI service to answer questions.
- **Works for articles too**: Policies and articles share one form, so either can be filled from a file.
- **Members read the saved text**: They cannot download the original file, because it is not kept.
- **Out of scope**: Reading text from scanned images, reading several files at once, watching a folder for changes, and keeping version history.
