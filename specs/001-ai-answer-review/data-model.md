# Data Model: Question Answering with Policy Auto-Answers and Manager Review

**Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

Times are stored in UTC as ISO 8601 text.

## Account

| Field | Rules |
|-------|-------|
| id | Primary key |
| username | Required, unique |
| name | Required |
| role | `member` or `manager` |
| password_hash | scrypt hash with its own salt |

## Entry (knowledge base)

| Field | Rules |
|-------|-------|
| id | Primary key. Never reused, so an old citation cannot point to a new entry |
| title | Required after trimming |
| body | Required after trimming |
| type | `policy` or `article` |
| updated_at | Set on every save |

## Passage

A searchable piece of an entry. Rebuilt in the same transaction as its entry, so a search never sees old text (FR-022).

| Field | Rules |
|-------|-------|
| id | Primary key |
| entry_id | Entry. Deleted with it |
| text | Up to about 1,200 characters |

The full-text index covers the entry title and passage text.

## Question

| Field | Rules |
|-------|-------|
| id | Primary key |
| member_id | Account that asked |
| text | 1 to 2,000 characters after trimming |
| status | See below |
| ai_outcome | Empty while Created, then `answered`, `ready`, `none`, `failed`, `not_set_up` or `withheld` |
| sensitive_alert, injection_alert | Yes or no. Once yes, never cleared |
| answer_text | Empty until adjusted or answered |
| answer_citations | List of `{entryId, title}` copied when the answer is saved (FR-023). An auto answer uses its policy sources. A manager's answer uses the current suggestion's sources, or none if there is no suggestion or it was rejected |
| adjusted_by, answered_by | Manager accounts. `answered_by` is empty for an auto answer |
| created_at | Set on submission |
| adjusted_at | Last time a manager saved changed text |
| answered_at | When the member could first see the answer |
| remove_at | `answered_at` + 90 days if `sensitive_alert` is yes, otherwise empty |
| version | Starts at 1 and increases on every change |

**Rules**

- A member sees `answer_text` only when `answered_at` is set.
- Every query for either role leaves out questions whose `remove_at` has passed. The record stays stored (FR-035).
- Every change must name the version it was based on. If the version has moved on, nothing is saved (FR-016).

## Suggestion

Kept for the record, including rejected ones (FR-017).

| Field | Rules |
|-------|-------|
| id | Primary key |
| question_id | Question |
| text | Required |
| citations | List of `{entryId, title, quote}`. The quote is the checked text from the passage |
| rejected_by, rejected_at | Empty unless rejected |
| created_at | Set on creation |

The current suggestion is the newest one that is not rejected. A withheld draft is not stored.

## Status changes

| From | Event | To | Also set |
|------|-------|----|----------|
| (new) | Member submits | Created | created_at |
| Created | Every auto-answer rule passes | Auto Answer | answer, citations, answered_at |
| Created | Anything else, including a failure | Pending for approval | ai_outcome, alerts, suggestion if any |
| Pending for approval | Generate again, every rule passes, no alert | Auto Answer | answer, citations, answered_at |
| Pending for approval | Generate again, anything else | Pending for approval | ai_outcome, alerts, suggestion if any |
| Pending for approval | Reject suggestion | Pending for approval | rejected_by, rejected_at |
| Pending for approval, Adjusted | Save changed text | Adjusted | answer, adjusted_by, adjusted_at |
| Pending for approval, Adjusted | Send | Answer by Manager | answer, answered_by, answered_at, remove_at |

- Any other change is refused.
- If a manager changes a suggestion or saved answer and sends it in one step, the adjusted fields are set too.
- Generate again is allowed only while pending with no current suggestion and no alert. If the key is missing or refused, nothing changes (FR-026).
- On startup, any question left in Created by a crash moves to Pending for approval with outcome `failed`.
