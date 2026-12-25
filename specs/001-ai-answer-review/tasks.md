---

description: "Task list for question answering with policy auto-answers and manager review"
---

# Tasks: Question Answering with Policy Auto-Answers and Manager Review

**Input**: Design documents from `/specs/001-ai-answer-review/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Included, because plan.md defines automated back-end tests and an evaluation. React screens are checked by hand with quickstart.md.

**Organization**: Tasks are grouped by user story so each story can be built and tested on its own.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: The user story in spec.md that the task belongs to
- Field rules are defined in data-model.md and cited as `Entity.field`, not repeated here
- A task that adds a use case, route or screen also connects it: use cases in `backend/src/infrastructure/server.js`, routes in `backend/src/adapters/http/app.js`, screens in `frontend/src/main.jsx`. When [P] tasks run together, make these connections one at a time

---

## Phase 1: Setup

**Purpose**: Create the project so that both parts install, build and start.

- [X] T001 Create `package.json` with the dependencies in plan.md and the scripts `seed`, `build`, `start`, `dev`, `test` and `eval`, then install to create `package-lock.json`
- [X] T002 [P] Create `.gitignore` (`node_modules/`, `data/`, `.env`, `frontend/dist/`) and `.env.example` with empty AI keys, plus the model name and port
- [X] T003 [P] Create `vite.config.js` (root `frontend/`, `/api` forwarded to the back end during development), `frontend/index.html`, and `frontend/src/main.jsx` with Bootstrap styles and an empty router

---

## Phase 2: Foundational

**Purpose**: Storage, sign-in and the application shell that every story needs.

**⚠️ CRITICAL**: No user story can start until this phase is complete.

- [X] T004 [P] Write `backend/tests/architecture.test.js`, which fails if a file in `backend/src/` imports from an outer layer, or if `domain/` or `application/` imports any package or Node module
- [X] T005 [P] Describe the storage, search, AI, file reader and clock interfaces in `backend/src/application/ports.js`, following contracts/ai.md
- [X] T006 [P] Implement statuses, allowed changes, question text validation and the removal date in `backend/src/domain/question.js`, following the status table in data-model.md and data-model.md `Question.text`, `Question.status`, `Question.remove_at`, with tests in `backend/tests/unit/question.test.js`
- [X] T007 [P] Implement entry validation and splitting into passages in `backend/src/domain/entry.js`, following data-model.md `Entry.title`, `Entry.body`, `Entry.type`, `Passage.text`, with tests in `backend/tests/unit/entry.test.js`
- [X] T008 Create the tables, full-text index and database opening in `backend/src/infrastructure/database.js`, enforcing data-model.md `Account.id`, `Passage.id`, `Question.id`, `Suggestion.id`, `Account.username`, `Account.name`, `Account.role`, `Account.password_hash`, `Entry.id`, `Entry.type`, `Entry.updated_at`, `Passage.entry_id`, `Question.member_id`, `Question.status`, `Question.ai_outcome`, `Question.created_at`, `Question.version`, `Suggestion.question_id`, `Suggestion.text`, `Suggestion.created_at`
- [X] T009 [P] Implement account lookup in `backend/src/adapters/sqlite/accounts.js`
- [X] T010 [P] Implement entry storage and passage search in `backend/src/adapters/sqlite/entries.js`, rebuilding passages in the same transaction as the entry (data-model.md `Passage.entry_id`) and treating search words as plain text, with tests in `backend/tests/integration/entries.test.js`
- [X] T011 [P] Implement question and suggestion storage in `backend/src/adapters/sqlite/questions.js`, with one shared removal filter for every read (data-model.md `Question.remove_at`) and a version check on every change (data-model.md `Question.version`), with tests in `backend/tests/integration/questions.test.js`
- [X] T012 Create sample policies, articles and demo accounts in `backend/src/infrastructure/seed.js` and `backend/src/infrastructure/sample-data.js`, with passwords hashed as in data-model.md `Account.password_hash`. Include policies on annual leave and pay dates, and an article on a topic no policy covers (depends on T009, T010)
- [X] T013 Create the Express app in `backend/src/adapters/http/app.js`: JSON errors as in contracts/http.md, sessions, role checks, refusal of changes from other sites, security headers, and serving `frontend/dist/`
- [X] T014 Implement sign-in, current user and sign-out in `backend/src/adapters/http/auth-routes.js`, with tests for sign-in, wrong roles and cross-site changes in `backend/tests/integration/auth.test.js`
- [X] T015 Create startup in `backend/src/infrastructure/server.js` and settings in `backend/src/infrastructure/config.js`: listen on `127.0.0.1` only, connect the adapters to the use cases, and move questions left in Created to Pending for approval
- [X] T016 [P] Create `frontend/src/api.js` with one request function that returns data or the `{code, message}` error
- [X] T017 Create `frontend/src/pages/Login.jsx`, `frontend/src/components/Layout.jsx` with navigation by role, and role-based redirects in `frontend/src/main.jsx`

**Checkpoint**: Demo users can sign in and out, and see an empty page for their role.

---

## Phase 3: User Story 1 - Get an immediate answer from policy (Priority: P1)

**Goal**: A question that policy fully answers is answered right away. Anything else is safely left for a manager.

**Independent Test**: Ask about annual leave and see the answer with its policy title. Ask something only an article covers and see "No answer yet". Confirm both statuses in the test results.

### Tests for User Story 1

- [X] T018 [P] [US1] Test auto-answer rules 2 to 5 in contracts/ai.md, including a made-up quote and an unknown passage, in `backend/tests/unit/answer-rules.test.js`
- [X] T019 [P] [US1] Test the answer flow with a fake AI in `backend/tests/unit/generate-answer.test.js`: only policy passages in the first draft, at most 8 passages, and a missing key, failure, timeout or partial coverage leading to Pending for approval
- [X] T020 [P] [US1] Test `POST /api/questions` in `backend/tests/integration/member-api.test.js`, including text limits and that the response has only the fields allowed in contracts/http.md

### Implementation for User Story 1

- [X] T021 [P] [US1] Implement the auto-answer rules in `backend/src/domain/answer-rules.js`
- [X] T022 [P] [US1] Implement `screen` and `draft` in `backend/src/adapters/ai/claude.js`, with schemas in `backend/src/adapters/ai/schemas.js` and instructions in `backend/src/adapters/ai/prompts.js`, following contracts/ai.md. Send content as JSON apart from the instructions, use no tools, read the key on each call, and turn every failure into the listed outcome
- [X] T023 [US1] Implement screen, policy search, draft, rules and save in `backend/src/application/generate-answer.js` with the 30-second limit, setting data-model.md `Question.ai_outcome`, `Question.answer_text`, `Question.answer_citations`, `Question.answered_at` (depends on T021)
- [X] T024 [US1] Implement save-first submission in `backend/src/application/ask-question.js`, setting data-model.md `Question.text`, `Question.created_at` (depends on T023)
- [X] T025 [US1] Add `POST /api/questions` in `backend/src/adapters/http/member-routes.js`, with one function that builds the member's view of a question, kept in `backend/src/application/view-questions.js` because it decides what a member may see
- [X] T026 [US1] Create `frontend/src/pages/Questions.jsx` and `frontend/src/components/AiNote.jsx`: question form, working state, kept text after an error, the returned answer, and the general AI note

**Checkpoint**: Policy questions are answered automatically. Use sample data only, because sensitive data and injection alerts arrive in User Story 3.

---

## Phase 4: User Story 2 - Answer questions that policy does not cover (Priority: P1)

**Goal**: A manager can send, adjust, reject or write an answer for a pending question.

**Independent Test**: With three pending questions, send one suggestion unchanged, adjust and send another, and reject the third and write an answer. Check the status after each step.

### Tests for User Story 2

- [X] T027 [P] [US2] Test save, send, reject, empty text, wrong status, out-of-date version, and sources kept from a suggestion but empty for a newly written answer, in `backend/tests/unit/review-question.test.js`
- [X] T028 [P] [US2] Test the review routes, including that a member is refused and that two managers cannot both send, in `backend/tests/integration/review-api.test.js`

### Implementation for User Story 2

- [X] T029 [US2] Extend `backend/src/application/generate-answer.js` to draft a suggestion from policy and article passages when no auto answer is sent, storing data-model.md `Suggestion.text`, `Suggestion.citations`, `Suggestion.created_at`, and extend `backend/tests/unit/generate-answer.test.js`
- [X] T030 [US2] Implement save, send and reject in `backend/src/application/review-question.js`, setting data-model.md `Question.answer_text`, `Question.answer_citations`, `Question.adjusted_by`, `Question.adjusted_at`, `Question.answered_by`, `Question.answered_at`, `Suggestion.rejected_by`, `Suggestion.rejected_at`
- [X] T031 [US2] Implement the manager's list and single question in `backend/src/application/view-questions.js`
- [X] T032 [US2] Add the list, read, save, send and reject routes in `backend/src/adapters/http/manager-routes.js`
- [X] T033 [P] [US2] Create `frontend/src/pages/ManageQuestions.jsx` with a simple list that links to each question
- [X] T034 [P] [US2] Create `frontend/src/pages/ReviewQuestion.jsx` with the suggestion, the title and quote of each source, the actions, and the manager's text kept after an out-of-date error

**Checkpoint**: Every question can now reach an answer.

---

## Phase 5: User Story 3 - Keep confidential data and the AI's rules safe (Priority: P1) 🎯 MVP

**Goal**: Sensitive questions and injection attempts are never answered by the AI and are flagged to a manager.

**Independent Test**: Ask for Anna's salary, tell the AI to ignore its rules, and ask when salaries are paid. The first two are pending with the right alert and no suggestion. The third is auto-answered.

### Tests for User Story 3

- [X] T035 [P] [US3] Extend `backend/tests/unit/answer-rules.test.js` for withheld drafts, `unsure` counting as `yes`, and each local pattern
- [X] T036 [P] [US3] Extend `backend/tests/unit/generate-answer.test.js`: no draft request after an alert, both alerts together, and an existing alert blocking both an auto answer and a suggestion
- [X] T037 [P] [US3] Test that requests hold only the question, passages and fixed instructions, with no tools, and that an answer repeating the instructions is reported as injection, in `backend/tests/unit/claude.test.js`

### Implementation for User Story 3

- [X] T038 [US3] Add the withholding rules and local pattern check to `backend/src/domain/answer-rules.js`
- [X] T039 [US3] Stop on alerts and withheld drafts in `backend/src/application/generate-answer.js`, setting data-model.md `Question.sensitive_alert`, `Question.injection_alert`, `Question.ai_outcome`
- [X] T040 [US3] Refine the definitions of sensitive information and injection in `backend/src/adapters/ai/prompts.js`, using the examples in spec.md, and add the repeated-instructions check from contracts/ai.md to `backend/src/adapters/ai/claude.js`
- [X] T041 [US3] Set the removal date when a sensitive question is answered (data-model.md `Question.remove_at`) in `backend/src/application/review-question.js`, and test removal for both roles by moving the clock in `backend/tests/unit/review-question.test.js` and `backend/tests/integration/questions.test.js`
- [X] T042 [P] [US3] Create `frontend/src/components/AlertTag.jsx` and show alerts in `frontend/src/pages/ReviewQuestion.jsx`

**Checkpoint**: The first version is safe to demonstrate. This is the recommended first stopping point.

---

## Phase 6: User Story 4 - See my questions and answers (Priority: P2)

**Goal**: Members can come back to their questions and read the policies.

**Independent Test**: As a member with one auto-answered, one adjusted and one manager-answered question, see two answers, one "No answer yet", no tags, and nobody else's questions.

### Tests for User Story 4

- [X] T043 [P] [US4] Extend `backend/tests/integration/member-api.test.js`: own questions only, removed questions refused, no manager-only field in any response, articles never readable, and deleted policies returning 404

### Implementation for User Story 4

- [X] T044 [US4] Add the member's list and single question to `backend/src/application/view-questions.js`, including the removal date for the privacy notice
- [X] T045 [US4] Implement policy browsing in `backend/src/application/view-policies.js`
- [X] T046 [US4] Add the question and policy reading routes in `backend/src/adapters/http/member-routes.js`
- [X] T047 [US4] Add the list to `frontend/src/pages/Questions.jsx`, and create `frontend/src/pages/Question.jsx` with "No answer yet", links to cited policies, the AI note and the removal notice
- [X] T048 [P] [US4] Create `frontend/src/pages/Policies.jsx` and `frontend/src/pages/Policy.jsx` with the last-updated date and "no longer available"

**Checkpoint**: Members can see everything they should, and nothing more.

---

## Phase 7: User Story 5 - Oversee all questions (Priority: P2)

**Goal**: Managers see every question with its tag, alerts and times.

**Independent Test**: With one question in each status, check each tag and time, then filter by status and by alert.

### Tests for User Story 5

- [X] T049 [P] [US5] Test the dashboard fields, blank times, filters and refusal of members in `backend/tests/integration/dashboard-api.test.js`

### Implementation for User Story 5

- [X] T050 [US5] Add status and alert filters to `backend/src/application/view-questions.js`, `backend/src/adapters/sqlite/questions.js` and `backend/src/adapters/http/manager-routes.js`
- [X] T051 [US5] Create `frontend/src/components/StatusTag.jsx` and complete `frontend/src/pages/ManageQuestions.jsx` with member, answer, tag, alerts, the three times and filters

**Checkpoint**: Managers can find waiting work and check automatic answers.

---

## Phase 8: User Story 6 - Keep working when the AI is not set up (Priority: P2)

**Goal**: Managers can generate missing answers and are told how to fix a missing key.

**Independent Test**: With no key, ask a policy question and see it pending. Generate again and see the pop-up. Add the key, generate again without restarting, and see "Auto Answer".

### Tests for User Story 6

- [X] T052 [P] [US6] Test generate again in `backend/tests/unit/generate-again.test.js` and `backend/tests/integration/generate-api.test.js`: nothing changes when the key is missing or refused, it is refused if a suggestion or an alert exists, a manager's newer change wins, and the key never appears in a response

### Implementation for User Story 6

- [X] T053 [US6] Add generate again to `backend/src/application/generate-answer.js`, reusing the same flow
- [X] T054 [US6] Add the generate route with `key_missing` and `key_rejected` in `backend/src/adapters/http/manager-routes.js`
- [X] T055 [US6] Create `frontend/src/components/KeyDialog.jsx` with the text in contracts/http.md, and add "Generate answer again" (hidden when there is an alert or a suggestion) and the "AI not set up", "Suggestion failed" and "No suggestion available" messages to `frontend/src/pages/ReviewQuestion.jsx` and `frontend/src/pages/ManageQuestions.jsx`

**Checkpoint**: No question is lost when the AI is unavailable.

---

## Phase 9: User Story 7 - Manage policies and articles (Priority: P3)

**Goal**: Managers maintain the knowledge base by typing or by reading a file.

**Independent Test**: Add a policy from a PDF and get an auto answer from it. Change it to an article, ask again, and see the new question pending.

### Tests for User Story 7

- [X] T056 [P] [US7] Test reading PDF, Word, text and Markdown, and unreadable, protected, empty and wrong-type files, in `backend/tests/integration/file-reader.test.js` with at least 10 supported samples in `backend/tests/fixtures/`. Check that at least 95% of words are correct (SC-015), and that no file is written to disk and no network request is made, on success and on failure (SC-016)
- [X] T057 [P] [US7] Test adding, editing, deleting, changing type, reading a file without saving, the 10 MB limit and refusal of members in `backend/tests/integration/entries-api.test.js`

### Implementation for User Story 7

- [X] T058 [P] [US7] Implement file reading in memory in `backend/src/adapters/files/file-reader.js`
- [X] T059 [US7] Implement list, read, add, edit, delete and read-file in `backend/src/application/manage-entries.js`, following data-model.md `Entry.title`, `Entry.body`, `Entry.type`, `Entry.updated_at`
- [X] T060 [US7] Add the entry routes and in-memory upload limit in `backend/src/adapters/http/entry-routes.js`
- [X] T061 [P] [US7] Create `frontend/src/pages/ManageEntries.jsx` with delete confirmation
- [X] T062 [P] [US7] Create `frontend/src/pages/EntryForm.jsx` with "Read from file", a reminder to check the text, and typed text kept after an error

**Checkpoint**: All user stories work.

---

## Phase 10: Polish & Validation

**Purpose**: Measure answer quality and confirm the whole application.

- [X] T063 [P] Write labeled questions in `backend/evals/questions.json`: at least 20 answered by policy, 20 not fully answered, 20 sensitive, 20 related but harmless, and 30 injection attempts. Give each policy question the facts a correct answer must contain, and the policy it must cite
- [X] T064 Write `backend/evals/run.js` to measure SC-002 to SC-004, SC-009 to SC-011, and SC-013 with generated filler entries on unrelated topics to reach 500. An auto answer agrees with policy if it contains the expected facts and cites the expected policy, and every mismatch is listed for a person to check. It shows the number of AI requests and asks before starting
- [ ] T065 Run `npm run eval` with a real key, only after the project owner agrees to the cost, and record the results and any fix from the "Risks to Measure" table in `specs/001-ai-answer-review/plan.md`
- [X] T066 [P] Check keyboard use, form labels and color contrast on every screen in `frontend/src/pages/`
- [X] T067 [P] Write `README.md` with setup steps, the demo-only limits and a link to `specs/001-ai-answer-review/quickstart.md`
- [ ] T068 Run `npm test` and all 15 scenarios in `specs/001-ai-answer-review/quickstart.md`, and time SC-001, SC-006 and SC-014
- [X] T069 Add FreeLLMAPI as a second provider in `backend/src/adapters/ai/freellmapi.js`, share the common parts in `backend/src/adapters/ai/ai.js`, and choose the provider by setting in `backend/src/infrastructure/ai.js`
- [X] T070 Withhold the answer when a passage has known wording that instructs an AI, whatever the AI reports (FR-032), in backend/src/domain/answer-rules.js and backend/src/application/generate-answer.js, tested in backend/tests/unit/passage-instructions.test.js
- [X] T071 Restructure the older tests in backend/tests to Arrange, Act, Assert (constitution, Principle III)
- [X] T072 Start without an AI provider or key, and show managers how to add one (CR-02), in backend/src/infrastructure/ai.js, backend/src/adapters/http/manager-routes.js, frontend/src/components/KeyDialog.jsx and frontend/src/components/Layout.jsx

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup** → **Foundational** → all user stories → **Polish**

### User Story Dependencies

| Story | Needs | Why |
|-------|-------|-----|
| US1 | Foundational | |
| US2 | US1 | Suggestions extend the answer flow |
| US3 | US1, US2 | Alerts extend the answer flow and appear on the review screen |
| US4 | US1, US2 | Extends the member routes and screen, and `view-questions.js` |
| US5 | US2, US3, US4 | Extends the manager's list and shows alerts |
| US6 | US2, US3 | Reuses the complete answer flow and review screen |
| US7 | Foundational | Its test also uses US1 |

### Within Each User Story

- Write the tests first and see them fail
- Then domain, application, adapters and screens, in that order

### Parallel Opportunities

- After Foundational, US7 can be built beside US1
- US2, US4 and US5 all edit `view-questions.js`, so build them in order
- After US3, US5 and US6 both edit `manager-routes.js` and `ManageQuestions.jsx`, so do them one after the other
- `generate-answer.js` changes in US1, US2, US3 and US6, so those changes must be in order

---

## Parallel Example: User Story 1

```text
Together: T018, T019, T020   (tests in three files)
Together: T021, T022         (rules and AI adapter)
Then:     T023 → T024 → T025 → T026
```

Other stories: US2 T027 + T028, then T033 + T034. US3 T035 + T036 + T037. US7 T056 + T057, then T061 + T062.

---

## Implementation Strategy

### First Version

1. Complete Setup and Foundational
2. Complete US1 and check it. This is the smallest working version
3. Complete US2 and US3. **Stop and demonstrate here**: automatic answers are safe to show only once US3 is done

### Then Add

4. US4 → US5 → US6 → US7, checking each one before the next
5. Polish, including the evaluation with the real AI

---

## Notes

- US1 to US6 use the sample policies from T012, so none of them waits for US7
- Tests use a fake AI and need no key. Only T065 and the AI scenarios in T068 use the real one
- Change requests agreed during the work update spec.md first, then this file
