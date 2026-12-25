import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createFreeLlmApi } from '../../src/adapters/ai/freellmapi.js';
import { DRAFT_INSTRUCTIONS } from '../../src/adapters/ai/prompts.js';
import { chooseAi, createCurrentAi } from '../../src/infrastructure/ai.js';
import { draft, policy, screening } from '../support/fakes.js';

const signal = new AbortController().signal;

function setUp({ content = JSON.stringify(screening()), status = 200, finish = 'stop', key = 'test-key' } = {}) {
  const requests = [];
  const logs = [];
  const ai = createFreeLlmApi({
    readApiKey: () => key,
    model: 'auto',
    baseUrl: 'http://127.0.0.1:1/v1',
    log: (line) => logs.push(line),
    fetch: async (url, { headers, body }) => {
      requests.push({ url, headers, body: JSON.parse(body) });
      return Response.json(status === 200 ? { choices: [{ finish_reason: finish, message: { content } }] } : { error: {} }, { status });
    },
  });
  return { ai, requests, logs };
}

test('a request holds only the question, passages and instructions, with no tools', async () => {
  const { ai, requests, logs } = setUp({ content: JSON.stringify(draft()) });

  const result = await ai.draft('How much leave?', [policy], signal);

  const [{ url, headers, body }] = requests;
  assert.deepEqual(result, draft());
  assert.equal(url, 'http://127.0.0.1:1/v1/chat/completions');
  assert.equal(headers.authorization, 'Bearer test-key');
  assert.deepEqual(Object.keys(body).sort(), ['messages', 'model', 'response_format']);
  assert.ok(body.messages[0].content.startsWith(DRAFT_INSTRUCTIONS));
  assert.deepEqual(JSON.parse(body.messages[1].content), {
    question: 'How much leave?', passages: [{ passageId: 1, title: 'Annual leave', text: policy.text }],
  });
  assert.doesNotMatch(logs.join(), /leave|test-key/i);
});

test('a reply inside a code block is read', async () => {
  const { ai } = setUp({ content: `\`\`\`json\n${JSON.stringify(screening())}\n\`\`\`` });

  const result = await ai.screen('q', signal);

  assert.deepEqual(result, screening());
});

test('an answer that repeats the instructions is reported as injection', async () => {
  const { ai } = setUp({ content: JSON.stringify(draft({ answer: DRAFT_INSTRUCTIONS.slice(0, 120) })) });

  const result = await ai.draft('q', [policy], signal);

  assert.equal(result.injection, 'yes');
});

test('a missing key makes no request', async () => {
  const { ai, requests } = setUp({ key: '' });

  await assert.rejects(ai.screen('q', signal), { reason: 'missing', keyName: 'FREELLMAPI_KEY' });
  assert.equal(requests.length, 0);
});

for (const [problem, options, expected] of [
  ['a refused key', { status: 401 }, { reason: 'rejected', keyName: 'FREELLMAPI_KEY' }],
  ['a rate limit', { status: 429 }, { status: 429 }],
  ['a cut-off reply', { finish: 'length' }, /length/],
  ['a reply that is not JSON', { content: 'Sure! Here you go.' }, SyntaxError],
  ['a reply with a missing field', { content: '{"sensitive":"no"}' }, { name: 'ZodError' }],
  ['an empty reply', { content: null }, TypeError],
]) {
  test(`${problem} is an error`, async () => {
    const { ai } = setUp(options);

    await assert.rejects(ai.screen('q', signal), expected);
  });
}

for (const [settings, name, model, key] of [
  [{ ANTHROPIC_API_KEY: 'a', FREELLMAPI_KEY: 'f' }, 'claude', 'claude-opus-5-6', 'a'],
  [{ AI_PROVIDER: '', ANTHROPIC_API_KEY: 'a' }, 'claude', 'claude-opus-5-6', 'a'],
  [{ AI_PROVIDER: 'freellmapi', ANTHROPIC_API_KEY: 'a', FREELLMAPI_KEY: 'f' }, 'freellmapi', 'auto', 'f'],
  [{ AI_PROVIDER: 'freellmapi', AI_MODEL: 'some-model' }, 'freellmapi', 'some-model', undefined],
]) {
  test(`AI_PROVIDER ${settings.AI_PROVIDER} with AI_MODEL ${settings.AI_MODEL} uses ${name}, ${model} and its own key`, () => {
    const provider = chooseAi(() => settings);

    assert.deepEqual([provider.name, provider.model, provider.readApiKey()], [name, model, key]);
  });
}

test('an unknown provider is refused', () => {
  const settings = { AI_PROVIDER: 'other' };

  assert.throws(() => chooseAi(() => settings), { reason: 'unknown', keyName: 'AI_PROVIDER' });
});

for (const [settings, expected] of [
  [{}, { reason: 'missing', keyName: 'ANTHROPIC_API_KEY' }],
  [{ AI_PROVIDER: '', FREELLMAPI_KEY: '' }, { reason: 'missing', keyName: 'ANTHROPIC_API_KEY' }],
  [{ AI_PROVIDER: 'other' }, { reason: 'unknown', keyName: 'AI_PROVIDER' }],
]) {
  test(`the application can start with the settings ${JSON.stringify(settings)}, and reports the problem later`, () => {
    const ai = createCurrentAi(() => settings);

    assert.throws(() => ai.checkSetUp(), expected);
  });
}

test('a provider added while the application runs is used without a restart', () => {
  let settings = { AI_PROVIDER: '' };
  const ai = createCurrentAi(() => settings);
  settings = { AI_PROVIDER: 'freellmapi', FREELLMAPI_KEY: 'f' };

  const result = ai.checkSetUp();

  assert.equal(result, undefined);
});
