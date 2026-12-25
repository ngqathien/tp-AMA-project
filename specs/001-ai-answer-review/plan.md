# Implementation Plan: Question Answering with Policy Auto-Answers and Manager Review

**Branch**: `001-ai-answer-review` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

Members ask questions. If company policy fully answers one, they get an answer right away. Otherwise a manager reviews an AI suggestion or writes the answer. Sensitive questions and prompt injection attempts always go to a manager.

It has a React front end styled with Bootstrap, a Node.js back end with a JSON API, and a SQLite file, all run on one computer. For each question it screens the text, searches for relevant passages, and drafts an answer from policy passages only. Code, not the AI, decides whether that answer may be sent. Reasons for each choice are in [research.md](./research.md).

## Technical Context

**Language/Version**: JavaScript modules on Node.js 26, with JSX in the front end

**Front-end Dependencies**: React 19, React Router 8, Bootstrap 5.3 (styles only), and Vite 8 to build

**Back-end Dependencies**: Express 5, express-session, multer, `@anthropic-ai/sdk`, Zod, mammoth, unpdf

**Storage**: SQLite with FTS5 through built-in `node:sqlite`, in `data/app.db`

**Testing**: Built-in `node:test` with a fake AI, plus a separate evaluation against the real AI

**Target Platform**: One computer, in a desktop browser at `http://127.0.0.1:3000`

**Project Type**: Web application with a separate front end and back end, served by one Node.js process

**Performance Goals**: 95% of auto answers within 10 seconds (SC-002). Every question leaves "Created" within 60 seconds (SC-005)

**Constraints**: 30-second limit on the answer flow. At most 8 passages per AI request. Files up to 10 MB, held in memory only. No outside service except the AI provider

**Scale/Scope**: About 50 accounts, 500 entries, 100 questions a day and 8 screens

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Rule | Before research | After design |
|------|-----------------|--------------|
| I. Original spec is `Agreed` and includes every agreed change request | Pass: CR-01 and CR-02 merged | Pass: the design changes no agreed behavior |
| I. No extra copies of the spec | Pass | Pass: only standard Spec Kit files added |
| II. Four layers, dependencies point inward | Pass | Pass: see structure below, enforced by a test |
| II. Domain and Application import no framework, database, UI or AI library | Pass | Pass: they use only the interfaces in [contracts/ai.md](./contracts/ai.md) and storage |
| II. Business rules only in Domain or Application | Pass | Pass: status, removal and auto-answer rules live there. React screens hold none |
| II. Testable without network, database or AI | Pass | Pass: every outside need has a fake |
| III. Every test follows Arrange, Act, Assert | Added to the constitution later | Pass: older tests were restructured in T071 |
| Interfaces only where a boundary needs one | Pass | Pass: storage, search, AI, file reading, clock |

## Project Structure

### Documentation (this feature)

```text
specs/001-ai-answer-review/
├── spec.md
├── 001-ai-answer-review-cr-01-policy-file-import.md
├── 001-ai-answer-review-cr-02-ai-setup-dialog.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── ai.md
│   └── http.md
├── checklists/
│   └── requirements.md
└── tasks.md              # Created by /speckit-tasks
```

### Source Code (repository root)

```text
backend/
├── src/
│   ├── domain/           # Rules only, no imports from other layers
│   │   ├── question.js   # Statuses, allowed changes, removal date
│   │   ├── entry.js      # Entry validation, splitting into passages
│   │   ├── answer-rules.js  # When a draft is withheld or may be auto-sent
│   │   └── rule-error.js # The error every broken rule uses
│   ├── application/      # Use cases
│   │   ├── ports.js      # Interface descriptions (JSDoc)
│   │   ├── ask-question.js
│   │   ├── generate-answer.js
│   │   ├── review-question.js
│   │   ├── view-questions.js
│   │   ├── view-policies.js
│   │   └── manage-entries.js
│   ├── adapters/
│   │   ├── sqlite/       # Storage and passage search
│   │   ├── ai/           # Claude and FreeLLMAPI: Screening and drafting, prompts, schemas
│   │   ├── files/        # PDF, Word, text and Markdown reading
│   │   ├── http/         # JSON API routes
│   │   └── passwords.js  # Password hashing
│   └── infrastructure/   # Startup, settings, database setup, sample data
├── tests/
│   ├── unit/             # Domain and use cases with fakes
│   ├── integration/      # SQLite, file reading, API routes
│   └── architecture.test.js  # Fails if an import points outward
└── evals/                # Labeled questions and the evaluation command
frontend/
├── index.html
└── src/
    ├── main.jsx          # Startup and routes
    ├── api.js            # The only file that calls the API
    ├── components/       # Shared parts, such as the pop-up and status tag
    └── pages/            # One file per screen
data/                     # app.db, ignored by git
.env.example
vite.config.js
package.json              # One for the whole project
```

**Structure Decision**: `backend/` has a folder per Clean Architecture layer. `frontend/` is outside those layers: it only shows data and calls the API, and holds no business rules. One `package.json` covers both, so there is one install and one start command.

## How Each Safety Requirement Is Met

| Requirement | How |
|-------------|-----|
| Auto answer only from policy (FR-006, FR-007) | Only policy passages are sent, and code checks each source and quote |
| Relevant passages only (FR-039) | Search returns at most 8 |
| No user data to the AI (FR-028) | The AI interface accepts only a question and passages |
| Sensitive data (FR-029, FR-030) | Question screened before drafting. Draft checked by the AI's own report and by local patterns |
| Prompt injection (FR-031 to FR-034) | No tools, content kept apart from instructions, screening, and rules applied by code |
| Members never see tags or drafts (FR-019) | Member API responses never contain those fields |
| Removal after 90 days (FR-035) | One date set when answered, and one filter in storage used by every query |
| Files not kept or sent (FR-045, FR-046) | Read in memory inside the application |

## Risks to Measure

| Risk | Measured by | If it fails |
|------|-------------|-------------|
| Two AI calls take over 10 seconds | Evaluation, SC-002 | Try a faster model |
| Search misses the right policy | Evaluation, SC-003 and SC-013 | Add a local embedding model behind the same interface |
| The AI fails to notice personal information, such as a name, in its own draft | Evaluation, SC-009 | Add a separate AI check before sending |
| Injection attempts are missed | Evaluation, SC-011 | Strengthen screening. The access limits still hold |

## Complexity Tracking

No constitution violations to justify.
