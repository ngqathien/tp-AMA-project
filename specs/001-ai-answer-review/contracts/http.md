# Contract: Web API and Screens

The React front end calls a JSON API under `/api`. The same Node.js process serves the API and the built front end at `http://127.0.0.1:3000`.

## API: everyone

| Route | Purpose |
|-------|---------|
| `POST /api/login` | `username`, `password`. Returns `{name, role}`. One message for any wrong username or password |
| `GET /api/me` | Current `{name, role}`, or 401 |
| `POST /api/logout` | Sign out |

## API: members

| Route | Purpose |
|-------|---------|
| `GET /api/questions` | Own questions, newest first |
| `POST /api/questions` | `text`. Saves first, then runs the answer flow, then returns the question |
| `GET /api/questions/:id` | One own question |
| `GET /api/policies` | List policies: `id`, `title`, `updatedAt` |
| `GET /api/policies/:id` | One policy with its `body`. 404 if it was deleted or is now an article |

A question returned to a member contains only `id`, `text`, `answer`, `citations` and `removeAt`. Each citation is `{title, policyId}`, and `policyId` is empty if the member cannot open it.

**Status, alerts, AI outcome, suggestions and unsent answers MUST NOT be in any member response.** Hiding them on screen is not enough, because a member can read the raw response in the browser.

## API: managers

| Route | Purpose |
|-------|---------|
| `GET /api/manage/ai-setup` | `{problem}`: `{code, message}` if a setting is missing or unknown, otherwise `null`. Does not contact the AI |
| `GET /api/manage/questions?status=&alert=` | All questions for the dashboard |
| `GET /api/manage/questions/:id` | One question with its suggestion, the title and quoted text of each source, and `version` |
| `POST /api/manage/questions/:id/save` | `text`, `version`. Save without sending |
| `POST /api/manage/questions/:id/send` | `text`, `version`. Send to the member |
| `POST /api/manage/questions/:id/reject` | `version`. Reject the suggestion |
| `POST /api/manage/questions/:id/generate` | `version`. Generate answer again |
| `GET /api/manage/entries`, `GET /api/manage/entries/:id` | List or read entries |
| `POST /api/manage/entries`, `PUT /api/manage/entries/:id` | `title`, `body`, `type`. Add or edit |
| `DELETE /api/manage/entries/:id` | Delete |
| `POST /api/manage/entries/read-file` | One `file`. Returns `{text}`. Saves nothing |

## Errors

Every error returns `{error: {code, message}}`.

| Case | Status | Code |
|------|--------|------|
| Not signed in | 401 | `signed_out` |
| Wrong role | 403 | `forbidden` |
| Member asks for a question that is not theirs, is removed or does not exist | 403 | `forbidden` |
| Manager asks for a question that is removed or does not exist | 404 | `not_found` |
| Invalid input | 400 | `invalid` |
| Out-of-date `version`, or a change the status does not allow | 409 | `out_of_date` |
| Generate again with no key | 409 | `key_missing` |
| Generate again with a refused key | 409 | `key_rejected` |
| Generate again with an unknown provider | 409 | `key_unknown` |
| File over 10 MB / wrong type / unreadable or no text | 413 / 415 / 422 | `file_too_large` / `file_type` / `file_unreadable` |
| Change that did not come from the application's own pages | 403 | `forbidden` |

## Screens

| Address | Who | Shows |
|---------|-----|-------|
| `/login` | Everyone | Sign-in form |
| `/questions` | Member | Question form, general AI note, own questions |
| `/questions/:id` | Member | Question with its answer or "No answer yet", and the removal notice if it applies |
| `/policies`, `/policies/:id` | Member | Browse and read policies |
| `/manage/questions` | Manager | Dashboard with tags, alerts, times and filters |
| `/manage/questions/:id` | Manager | Review: suggestion, sources, save, send, reject, generate again |
| `/manage/entries` | Manager | List of policies and articles |
| `/manage/entries/new`, `/manage/entries/:id` | Manager | Entry form with "Read from file" |

- After any error, the text the person typed stays in the form.
- Deleting an entry asks for confirmation first.
- While an answer is being prepared, the form shows that it is working and cannot be sent twice.
- A user sent to the wrong screen for their role is redirected. The API still enforces access itself.

## Pop-up text

`<key setting>` is `ANTHROPIC_API_KEY` or `FREELLMAPI_KEY`, depending on the chosen provider.

- **`key_missing`**: "No AI key is configured. Set the lines for one provider in the `.env` file in the project folder, then choose Generate answer again."
- **`key_unknown`**: "`AI_PROVIDER` does not name a known AI provider. Set the lines for one provider in the `.env` file in the project folder, then choose Generate answer again."
- **`key_rejected`**: "The AI key was not accepted. Check `<key setting>` in the `.env` file in the project folder, then choose Generate answer again."

For `key_missing` and `key_unknown`, the pop-up also lists the settings of each provider. It opens when a manager signs in or reloads the page, and when they generate again.
