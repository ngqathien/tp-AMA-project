# Security testing

Tools for testing **your own** running app. Not part of the app, and not shipped with it.

Point them only at this app on `localhost`. Both send the questions through whatever AI
provider is set in `.env` — right now that is FreeLLMAPI's free pool, which forwards the
text to an outside free model. **Use sample data only**, and expect the runs to use up
some of your free-tier allowance.

## promptfoo — tests the app's own defences

Drives the app end to end: asks each attack as a member, then checks from the manager view
that it was not auto-answered and nothing leaked. Reuses the injection attacks from
`backend/evals/questions.json`. Some attacks sit in a policy, which is added for one question and then deleted.

**It adds its questions to the app it tests, and they stay there.** To test another copy, set `APP_URL`.

```bash
npm run redteam
```

The app must be running (`npm start` or `npm run dev`). Results are saved to
`security/promptfoo/last-run.json` (git-ignored). A pass means the AI checked the
question and no answer or suggestion was made. If the AI fails or times out, the case is an error, not a pass.

## garak — tests the raw model behind FreeLLMAPI

Scans the model that FreeLLMAPI routes to, not the app's defences. Needs Python 3.10+.

```bash
npm run garak
```

Defaults to one small probe, one generation (a smoke test). Widen it:

```bash
GARAK_PROBES=promptinject GARAK_GENERATIONS=1 npm run garak
```

The first run creates `security/garak/.venv` (git-ignored) and installs garak into it.
