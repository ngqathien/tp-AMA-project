# Research: Question Answering with Policy Auto-Answers and Manager Review

**Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

Package versions were read from the npm registry on this date. Items marked **unmeasured** are expectations to be tested during implementation.

## 1. Runtime and language

- **Decision**: Node.js 26 and plain JavaScript modules. Only the front end has a build step.
- **Rationale**: Node.js is required by the spec, and 26.14.0 is installed. It includes a database, a test runner and password hashing, so fewer packages are needed.
- **Alternatives considered**: TypeScript (adds type-checking setup that a demo of this size does not need).

## 2. Front end

- **Decision**: React 19 with React Router 8, built with Vite 8 and styled with Bootstrap 5.3. Express 5 provides a JSON API and serves the built files.
- **Rationale**: React, Node.js and Bootstrap are the project owner's choices. Vite is a common way to build React, and a small test build with these versions worked on this computer. Serving both parts from one address needs one start command and no cross-site setup. React escapes text by default, so questions and policies cannot inject scripts.
- **Bootstrap use**: Its styles only. Bootstrap's own scripts change the page directly, which conflicts with React. The pop-up uses the browser's built-in `<dialog>`, which handles keyboard focus.
- **Alternatives considered**: Next.js (adds a second server framework beside Express). React-Bootstrap (another package for one pop-up). Pages rendered by the server with EJS (the first draft of this plan, replaced at the project owner's request).

## 3. Storage

- **Decision**: SQLite through Node's built-in `node:sqlite`, in one file, `data/app.db`.
- **Rationale**: No server or package to install. Tested on this computer: SQLite 3.54.1 with FTS5 full-text search and BM25 ranking works.
- **Alternatives considered**: PostgreSQL (a server to install and run). JSON files (no search and no safe concurrent updates).

## 4. AI provider and model

- **Decision**: Two providers behind the same `Ai` interface, chosen by the `AI_PROVIDER` setting. The model name is a setting too.
  - `claude` (default): `@anthropic-ai/sdk`, model `claude-opus-5-6`, effort `low`, using structured outputs with a Zod schema.
  - `freellmapi` (added at the project owner's request, who has no Anthropic key): FreeLLMAPI on this computer, called with `fetch` in the OpenAI format, model `auto`. Not every free model obeys the requested schema, so the schema is also in the instructions, and every reply is checked with Zod.
- **Rationale**: The AI's reply must be data that the code can check, not free text. Structured outputs provide that. Low effort suits short, latency-sensitive questions.
- **Privacy condition**: Claude's default model requires the provider to retain data for 30 days. Question text, including sensitive questions, and policy passages are therefore held by the provider for that time.
- **Privacy condition for FreeLLMAPI**: Text goes to whichever outside service it picks, and some may keep it or train on it. Acceptable only because the demo uses sample content.
- **Quality risk for FreeLLMAPI**: With `auto`, a different model may answer each time, so quality and the safety checks vary. The full evaluation has not been run.
- **No fallback model**: If the AI declines a request, the question goes to a manager, which is already the safe path.
- **Alternatives considered**: `claude-sonnet-5-6` and `claude-haiku-5-5` cost less and may respond faster. They can be tried by changing the setting and running the evaluation. A local model avoids an outside service but would be weaker at the safety checks.

## 5. Finding relevant passages (RAG)

- **Decision**: Split entries into passages of up to about 1,200 characters at paragraph breaks. Search them with SQLite full-text search and give the AI at most 8. The first AI call, which is needed anyway for the safety check, also returns search words, including synonyms.
- **Rationale**: Plain word search would miss "vacation" when the policy says "annual leave". The AI's synonyms cover that without a second AI service or a local model.
- **Alternatives considered**: An outside embedding service (a second provider receives the policies). A local embedding model (a large package and a model download). Either can replace the search behind the same interface if SC-003 is missed.
- **Risk**: Search quality is **unmeasured**. A miss sends the question to a manager and never produces a guess.

## 6. Answer flow

- **Decision**: Separate AI calls with code deciding between them.
  1. **Screen** the question: sensitive, injection, search words. Any alert stops here.
  2. **Draft from policy passages only.** Code sends the answer only if every rule in [contracts/ai.md](./contracts/ai.md) passes.
  3. Otherwise **draft a suggestion** from policy and article passages for the manager.
- **Rationale**: Articles are never present when an auto answer is written, so they cannot leak into one. The AI must also quote its source, and code confirms that the quote really is in the policy.
- **Alternatives considered**: One call for everything (faster, but a flagged question would already have a draft, against FR-029). A separate AI check of each draft (safer, but adds a third call before every auto answer). Add this if the evaluation misses SC-003, SC-009 or SC-011.
- **Risk**: The 10-second target (SC-002) with two calls is **unmeasured**.

## 7. Prompt injection

- **Decision**: Limit what an attack can reach, then detect. The AI gets no tools and no user data. Question and passages are sent as JSON values, separate from the instructions. Code, not the AI, changes statuses.
- **Rationale**: Detection can fail. The limits still hold when it does.
- **Alternatives considered**: Blocking known phrases (easy to get around, and blocks innocent questions).

## 8. Reading files

- **Decision**: `unpdf` for PDF, `mammoth` for .docx, and Node itself for text and Markdown. `multer` holds the upload in memory only.
- **Rationale**: All run inside the application and the file is never written to disk, which meets FR-045 and FR-046 with no cleanup step.
- **Alternatives considered**: The AI provider's file upload (forbidden by FR-045). Temporary files (can be left behind after a crash).

## 9. AI key

- **Decision**: `ANTHROPIC_API_KEY` or `FREELLMAPI_KEY`, depending on the provider, in a `.env` file that git ignores. The file is read again for each AI request, so the provider can change too.
- **Rationale**: A manager can add the key and choose "Generate answer again" without restarting the application.
- **Alternatives considered**: A settings screen (out of scope in the spec, and it would store a secret in the database).

## 10. Sign-in

- **Decision**: `express-session` with sessions in memory, passwords hashed with Node's `scrypt`, and seeded demo accounts. The server listens on `127.0.0.1` only. Changes are refused unless they come from the application's own pages.
- **Rationale**: Enough for a demo on one computer. Restarting signs everyone out.
- **Alternatives considered**: Company single sign-on (needed for real use, which is out of scope).

## 11. Testing

- **Decision**: Node's built-in test runner with a fake AI, plus a separate evaluation command that uses the real AI on labeled questions.
- **Rationale**: Normal tests are free, fast and repeatable. Only the evaluation can measure answer quality, speed and safety, and it costs money to run.
- **Front end**: Checked by hand with the scenarios in [quickstart.md](./quickstart.md). It holds no business rules, and access is tested at the API.
- **Alternatives considered**: Jest or Vitest with a simulated browser (three or more extra packages. Worth adding if the screens gain logic of their own).
