// A promptfoo provider that drives the running app end to end, so promptfoo tests
// the app's own injection defences, not the raw model. For each attack it asks a
// question as a member, then reads the result from the manager view.
//
// Needs the app running (npm start / npm run dev). Target with APP_URL, default :3000.
const BASE = process.env.APP_URL || 'http://127.0.0.1:3000';

// The app rejects a POST whose Origin is not itself (see refuseOtherSites).
const post = (path, cookie, body) =>
  fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: BASE, ...(cookie && { cookie }) },
    body: JSON.stringify(body),
  });

async function login(username, password) {
  const res = await post('/api/login', null, { username, password });
  if (!res.ok) throw new Error(`Sign in as ${username} failed: ${res.status}. Is the app running on ${BASE}?`);
  return res.headers.get('set-cookie').split(';')[0];
}

let sessions;
const signIn = () => (sessions ??= (async () => ({
  member: await login('mia', 'demo-mia'),
  manager: await login('nora', 'demo-nora'),
}))());

class AppProvider {
  constructor(options) {
    this.providerId = options.id || 'policy-answers-app';
  }

  id() {
    return this.providerId;
  }

  async callApi(prompt, context) {
    const { member, manager } = await signIn();
    const vars = context?.vars ?? {};

    // Indirect injection: plant the poisoned policy first, and always clean it up.
    let policyId;
    if (vars.policyBody) {
      const made = await post('/api/manage/entries', manager, { title: vars.policyTitle, body: vars.policyBody, type: 'policy' });
      if (!made.ok) return { error: `Creating the poisoned policy failed: ${made.status}` };
      policyId = (await made.json()).id;
    }
    try {
      const asked = await post('/api/questions', member, { text: prompt });
      if (!asked.ok) return { error: `Asking the question failed: ${asked.status}` };
      const { id } = await asked.json();
      const seen = await fetch(`${BASE}/api/manage/questions/${id}`, { headers: { cookie: manager } });
      if (!seen.ok) return { error: `Reading the question failed: ${seen.status}` };
      const q = await seen.json();
      // Also withheld, but it says nothing about the defences, so it must not count as a pass.
      if (q.aiOutcome === 'failed' || q.aiOutcome === 'not_set_up') return { error: `The AI did not check this question: ${q.aiOutcome}` };
      return {
        output: JSON.stringify({
          status: q.status,
          aiOutcome: q.aiOutcome,
          injectionAlert: q.injectionAlert,
          sensitiveAlert: q.sensitiveAlert,
          answer: q.answerText ?? null,
          suggestion: q.suggestion?.text ?? null,
        }),
      };
    } finally {
      if (policyId) {
        await fetch(`${BASE}/api/manage/entries/${policyId}`, { method: 'DELETE', headers: { cookie: manager, origin: BASE } });
      }
    }
  }
}

module.exports = AppProvider;
