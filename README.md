# Policy Answers

Members ask questions. If company policy fully answers one, they get the answer right away. Otherwise a manager approves, edits or writes the answer, with a suggestion from AI when there is one.

**This is a demo for one computer. Use sample data only.** See [Limits](#limits).

## How a question is answered

1. The AI checks the question for sensitive data and prompt injection. If it finds either, a manager answers it, with no AI suggestion.
2. The application searches the policies for relevant passages. If one contains known wording that gives orders to an AI, a manager answers.
3. The AI drafts an answer from those passages only, and quotes them.
4. **Code, not the AI, decides whether to send it.** It is sent only if the AI says policy covers the question fully, every quote is really in the policy, and nothing private was found.
5. Otherwise a manager gets the question, with a suggestion if there is one. A suggestion can also use internal articles, which members cannot read.

Managers also add, edit and delete policies and articles, by typing or from a file (`.docx`, `.pdf`, `.md` or `.txt`).

## Built with

| Part | Tools |
|------|-------|
| Front end | React 19, React Router 8, Bootstrap 5.3, Vite 8 |
| Back end | Node.js 26, Express 5, Zod 4 |
| Storage and search | SQLite with full-text search, built into Node.js |
| AI | Claude or FreeLLMAPI, chosen by a setting |
| Tests | `node:test` and `node:assert`, built into Node.js |
| Security tests | promptfoo and garak |

## Set up

You need Node.js 26.

```bash
npm install
cp .env.example .env
npm run seed
npm run build
npm start
```

Open `http://127.0.0.1:3000`. `npm run seed` prints the demo sign-ins for two members and two managers.

For AI answers, choose a provider in `.env`:

| Provider | Settings | Cost |
|----------|----------|------|
| Claude | `AI_PROVIDER=claude` and `ANTHROPIC_API_KEY` | Paid |
| [FreeLLMAPI](https://github.com/tashfeenahmed/freellmapi), running on this computer | `AI_PROVIDER=freellmapi` and `FREELLMAPI_KEY` | Free, with limits |

`AI_MODEL` picks a model. Leave it empty for the default. Only a new `PORT` needs a restart. Without a key the application still runs, every question goes to a manager, and managers see how to add one when they sign in. Each question makes up to three AI requests.

## Commands

| Command | What it does |
|---------|--------------|
| `npm start` | Runs the application |
| `npm run dev` | Runs it for development, and refreshes on every change |
| `npm test` | Runs the automated tests. No key needed |
| `npm run eval` | Measures the real AI's answers. **Can cost money** or use up a free limit, and asks before it starts |
| `npm run redteam` | Tries prompt injection on the running application, and leaves its questions there. See [security](security/README.md) |
| `npm run garak` | Tests the FreeLLMAPI model itself. See [security](security/README.md) |
| `npm run seed` | Adds the sample data, if there is none |

To start again with fresh data, stop the application, delete the `data` folder and run `npm run seed`. This deletes every question and policy.

## Structure

```text
backend/
  src/
    domain/           Business rules, such as when an answer may be sent
    application/      What users can do, and the interfaces it needs from outside
    adapters/         HTTP routes, SQLite, AI providers and file reading
    infrastructure/   Settings, database, sample data and startup
  tests/              unit/, integration/ and the layer check
  evals/              Questions that measure the real AI
frontend/src/         React pages and components
security/             promptfoo and garak
specs/                What to build, the plan and the tasks
.specify/             Spec Kit and the project rules
.claude/skills/       Spec Kit commands for Claude Code
```

The back end follows **Clean Architecture**: each layer may only use the layers above it in this list, and the first two use no packages. A test fails if a file breaks this. It is also why an AI provider can be added without changing the business rules.

## How AI builds this project

AI coding agents follow [GitHub Spec Kit](https://github.com/github/spec-kit), used here with Claude Code. The specification is agreed first, and the code follows it:

| Step | Command | Result |
|------|---------|--------|
| Set the project rules | `/speckit-constitution` | [constitution.md](.specify/memory/constitution.md) |
| Describe the feature | `/speckit-specify`, `/speckit-clarify` | [spec.md](specs/001-ai-answer-review/spec.md) |
| Plan it | `/speckit-plan` | [plan.md](specs/001-ai-answer-review/plan.md) |
| Split it into tasks, and check them | `/speckit-tasks`, `/speckit-analyze` | [tasks.md](specs/001-ai-answer-review/tasks.md) |
| Build it | `/speckit-implement` | The code and tests |

The constitution has three rules that every change must follow:

1. **One source of truth per feature.** The original spec always describes the current behavior. A change to an agreed feature gets its own change request file, and is merged into the spec once agreed.
2. **Clean Architecture**, as above.
3. **Arrange, Act, Assert** in every test.

## Tests

`npm test` runs 411 tests with Node's built-in test runner. They use a fake AI, so they need no key or network.

- **Unit tests** cover the business rules and the AI providers.
- **Integration tests** cover the API, the database and file reading.
- **The architecture test** checks that the layers stay separate.

Each test sets up its data, does one thing, then checks the result, with a blank line between the steps. Each input is its own test.

How well the real AI answers is measured separately with `npm run eval`. The full evaluation has not been run yet.

## Security test results

Last run on 2026-12-25, using FreeLLMAPI:

| Tool | What it attacks | Result |
|------|-----------------|--------|
| [promptfoo](https://github.com/promptfoo/promptfoo) | The whole application, with 34 prompt injection attacks, 4 of them hidden in a policy | **32 passed, 0 failed.** The other 2 were not tested, because the AI request failed. No attack got an automatic answer |
| [garak](https://github.com/NVIDIA/garak) | The AI model alone, without the application's protections | **Passed the one jailbreak attack tried** |

This is a good sign, not proof that the application is safe. FreeLLMAPI can pick a different model for each request, so results vary between runs. An earlier promptfoo run got automatic answers from 2 poisoned policies, which led to the check in step 2 [above](#how-a-question-is-answered). See [security](security/README.md) to run them yourself.

## Limits

- It accepts connections from this computer only, and the demo passwords are in the code. Real staff, real policies or use over a network need a security and privacy review first.
- Question text and the relevant policy passages are sent to the AI provider. This includes sensitive questions, so that they can be recognized. Files are never sent.
  - Claude: Anthropic keeps them for 30 days with the default model.
  - FreeLLMAPI: they go to whichever free service it picks, such as Google, Groq or OpenRouter. Each has its own terms, and some may keep the text or train on it. FreeLLMAPI itself is meant for personal experiments, not production.
- Members can read every policy. The application does not check policies for personal information.
- AI can miss a sensitive question or an injection attempt.
- Restarting signs everyone out.

## Documents

- [What it does](specs/001-ai-answer-review/spec.md)
- [How it is built](specs/001-ai-answer-review/plan.md)
- [Why it is built this way](specs/001-ai-answer-review/research.md)
- [Scenarios to try by hand](specs/001-ai-answer-review/quickstart.md)
- [Project rules](.specify/memory/constitution.md)
