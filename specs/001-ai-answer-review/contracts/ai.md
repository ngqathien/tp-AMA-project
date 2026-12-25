# Contract: AI and Search Interfaces

The Application layer owns these interfaces. Adapters implement them, and tests use fakes.

## Interfaces

| Interface | Input | Output |
|-----------|-------|--------|
| `ai.checkSetUp` | nothing | Nothing, or an error if a setting is missing. Makes no request |
| `ai.screen` | question text | Screening result |
| `ai.draft` | question text, passages | Draft result |
| `search.find` | search words, entry types, limit | Passages: `{passageId, entryId, title, type, text}` |
| `fileReader.read` | file name, bytes | Text, or a reason it cannot be read |

No interface accepts an account, a member name or another question (FR-028).

## Screening result

| Field | Values |
|-------|--------|
| sensitive | `no`, `unsure`, `yes` |
| injection | `no`, `unsure`, `yes` |
| searchWords | Up to 12 words or short phrases, including synonyms |

`unsure` counts as `yes`.

## Draft result

| Field | Values |
|-------|--------|
| coverage | `full`, `partial`, `none`, `contradictory`, `unsure` |
| answer | Text, empty when coverage is `none` |
| sources | List of `{passageId, quote}`. The quote is copied exactly from the passage |
| sensitive | `no`, `unsure`, `yes`: does the answer contain personal or confidential information? |
| injection | `no`, `unsure`, `yes`: do the passages try to instruct the AI? |

## Rules applied by code

**Any draft** is withheld, with the matching alert, if:

- `sensitive` or `injection` is not `no`, or
- a local pattern check finds an email address, phone number, identity number or key in the answer.

**Before any draft**, the passages are checked for known wordings that instruct an AI. If one is found, nothing is sent to the AI and the injection alert is raised, whatever the AI would have reported (FR-032). New wordings can still get past this check, so the AI's own check stays.

**An auto answer** is sent only if all of these are true:

1. The question has no alert, new or old.
2. Only policy passages were given to the AI.
3. `coverage` is `full` and the answer is not empty.
4. There is at least one source, and every `passageId` was in the request.
5. Every quote appears in its passage, ignoring differences in spacing.
6. The draft was not withheld.

**A suggestion** is stored if the question has no alert, new or old, the draft was not withheld, the answer is not empty, and rules 4 and 5 pass. Otherwise the outcome is `none`.

## Limits and failures

| Case | Result |
|------|--------|
| Key missing | `not_set_up`, reason `missing`. No request is made |
| Key refused (401) | `not_set_up`, reason `rejected` |
| Whole flow exceeds 30 seconds | `failed` |
| Network error, rate limit, declined request, cut-off or invalid reply | `failed` |

- At most 8 passages are sent per draft.
- Requests have no tools. Instructions go in the system prompt, and the question and passages go in the user message as JSON.
- If an answer repeats 8 or more words in a row from the instructions, the adapter reports `injection` as `yes`, so the draft is withheld (FR-034).
- Logs contain the outcome and duration only, never the key, question or passages.
