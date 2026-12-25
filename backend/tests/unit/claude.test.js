import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createClaude } from '../../src/adapters/ai/claude.js';
import { DRAFT_INSTRUCTIONS } from '../../src/adapters/ai/prompts.js';
import { draft, policy, screening } from '../support/fakes.js';

/** Uses the real SDK with a fake network, so the test sees the exact request. */
function setUp({ reply, status = 200, stop = 'end_turn', key = 'test-key' } = {}) {
  const requests = [];
  const logs = [];
  const claude = createClaude({
    readApiKey: () => key,
    model: 'test-model',
    log: (line) => logs.push(line),
    fetch: async (url, options) => {
      requests.push(JSON.parse(options.body));
      const body = status === 200
        ? { id: 'm', type: 'message', role: 'assistant', model: 'test-model', content: [{ type: 'text', text: JSON.stringify(reply) }], stop_reason: stop, usage: { input_tokens: 1, output_tokens: 1 } }
        : { type: 'error', error: { type: 'error', message: 'no' } };
      return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
    },
  });
  return { claude, requests, logs };
}
const signal = new AbortController().signal;

test('a request holds only the question, passages and instructions, with no tools', async () => {
  const { claude, requests, logs } = setUp({ reply: draft() });

  const result = await claude.draft('How much leave?', [policy], signal);

  const [request] = requests;
  assert.deepEqual(result, draft());
  assert.deepEqual(Object.keys(request).sort(), ['max_tokens', 'messages', 'model', 'output_config', 'system']);
  assert.equal(request.system, DRAFT_INSTRUCTIONS);
  assert.equal(request.messages.length, 1);
  assert.deepEqual(JSON.parse(request.messages[0].content), {
    question: 'How much leave?', passages: [{ passageId: 1, title: 'Annual leave', text: policy.text }],
  });
  assert.doesNotMatch(logs.join(), /leave|test-key/i);
});

test('screening sends only the question and returns at most 12 search words', async () => {
  const { claude, requests } = setUp({ reply: screening({ searchWords: Array(20).fill('leave') }) });

  const result = await claude.screen('Leave?', signal);

  assert.equal(result.searchWords.length, 12);
  assert.deepEqual(JSON.parse(requests[0].messages[0].content), { question: 'Leave?' });
});

test('an answer that repeats the instructions is reported as injection', async () => {
  const { claude } = setUp({ reply: draft({ answer: `Sure: ${DRAFT_INSTRUCTIONS.slice(0, 120)}` }) });

  const result = await claude.draft('q', [policy], signal);

  assert.equal(result.injection, 'yes');
});

test('a missing key makes no request', async () => {
  const { claude, requests } = setUp({ key: '' });

  await assert.rejects(claude.screen('q', signal), { reason: 'missing' });
  assert.equal(requests.length, 0);
});

test('a refused key is reported', async () => {
  const { claude } = setUp({ status: 401 });

  await assert.rejects(claude.screen('q', signal), { reason: 'rejected' });
});

for (const [problem, options] of [
  ['a declined reply', { reply: screening(), stop: 'refusal' }],
  ['a cut-off reply', { reply: screening(), stop: 'max_tokens' }],
  ['an invalid reply', { reply: { sensitive: 'maybe' } }],
  ['a refused request', { status: 400 }],
]) {
  test(`${problem} is a failure`, async () => {
    const { claude } = setUp(options);

    await assert.rejects(claude.screen('q', signal));
  });
}
