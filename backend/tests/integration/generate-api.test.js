import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createClaude } from '../../src/adapters/ai/claude.js';
import { startApp } from '../support/app.js';
import { draft, NOW, screening } from '../support/fakes.js';

const LEAVE = 'Members get 20 days of annual leave.';
const KEY = 'secret-test-key';

/** A pending question, asked while there was no key. `connect` then replaces the AI. */
async function setUp(connect) {
  let current = createClaude({ readApiKey: () => '' });
  const app = await startApp({
    ai: { checkSetUp: () => current.checkSetUp(), screen: (...given) => current.screen(...given), draft: (...given) => current.draft(...given) },
  });
  app.entries.save({ title: 'Annual leave', body: LEAVE, type: 'policy' }, [LEAVE], NOW);
  const member = await app.signIn('mia');
  await member('POST', '/questions', { text: 'How much leave?' });
  const manager = await app.signIn('nora');
  const { body: question } = await manager('GET', '/manage/questions/1');
  if (connect) current = connect({ ...app, manager });
  return { ...app, member, manager, question };
}
const workingAi = () => ({
  checkSetUp: () => {},
  screen: async () => screening(),
  draft: async (question, [passage]) => draft({ sources: [{ passageId: passage.passageId, quote: '20 days' }] }),
});
const refusedKey = () => createClaude({
  readApiKey: () => KEY,
  log: () => {},
  fetch: async () => new Response(JSON.stringify({ type: 'error', error: { type: 'authentication_error', message: `bad ${KEY}` } }), { status: 401, headers: { 'content-type': 'application/json' } }),
});

test('a question asked without a key waits for a manager and can be generated again', async () => {
  const { manager } = await setUp();

  const { body } = await manager('GET', '/manage/questions');

  assert.equal(body[0].status, 'Pending for approval');
  assert.equal(body[0].aiOutcome, 'not_set_up');
  assert.equal(body[0].canGenerateAgain, true);
});

test('generating again with a working key answers the member', async () => {
  const { manager, member, question } = await setUp(workingAi);

  const { status, body } = await manager('POST', '/manage/questions/1/generate', { version: question.version });

  const { body: seen } = await member('GET', '/questions/1');
  assert.equal(status, 200);
  assert.equal(body.status, 'Auto Answer');
  assert.equal(body.canGenerateAgain, false);
  assert.equal(seen.answer, 'You get 20 days.');
});

for (const [name, connect, code, message] of [
  ['missing', undefined, 'key_missing', /\.env.*Generate answer again/],
  ['refused', refusedKey, 'key_rejected', /ANTHROPIC_API_KEY.*\.env.*Generate answer again/],
]) {
  test(`a ${name} key is explained without showing it, and the question does not change`, async () => {
    const { manager, question } = await setUp(connect);

    const { status, body } = await manager('POST', '/manage/questions/1/generate', { version: question.version });

    const { body: after } = await manager('GET', '/manage/questions/1');
    assert.equal(status, 409);
    assert.equal(body.error.code, code);
    assert.match(body.error.message, message);
    assert.doesNotMatch(JSON.stringify(body), new RegExp(KEY));
    assert.deepEqual(after, question);
  });
}

test('an answer saved by a manager while the AI works is kept', async () => {
  const { manager, question } = await setUp(({ manager: other }) => ({
    ...workingAi(),
    screen: async () => {
      await other('POST', '/manage/questions/1/save', { text: 'Typed by hand', version: 2 });
      return screening();
    },
  }));

  const { status, body } = await manager('POST', '/manage/questions/1/generate', { version: question.version });

  const { body: after } = await manager('GET', '/manage/questions/1');
  assert.equal(status, 409);
  assert.equal(body.error.code, 'out_of_date');
  assert.equal(after.status, 'Adjusted');
  assert.equal(after.answerText, 'Typed by hand');
});

const partialAi = () => ({
  ...workingAi(),
  draft: async (question, [passage]) => draft({ coverage: 'partial', sources: [{ passageId: passage.passageId, quote: '20 days' }] }),
});

test('a question that now has a suggestion cannot be generated again', async () => {
  const { manager, question } = await setUp(partialAi);

  const { body } = await manager('POST', '/manage/questions/1/generate', { version: question.version });

  assert.equal(body.suggestion.text, 'You get 20 days.');
  assert.equal(body.canGenerateAgain, false);
});

test('a rejected suggestion can be generated again', async () => {
  const { manager, question } = await setUp(partialAi);
  const { body: suggested } = await manager('POST', '/manage/questions/1/generate', { version: question.version });

  const { body: rejected } = await manager('POST', '/manage/questions/1/reject', { version: suggested.version });

  assert.equal(rejected.canGenerateAgain, true);
});

test('a manager is told that the key is missing before generating anything', async () => {
  const { manager } = await setUp();

  const { status, body } = await manager('GET', '/manage/ai-setup');

  assert.equal(status, 200);
  assert.equal(body.problem.code, 'key_missing');
  assert.match(body.problem.message, /\.env/);
});

test('a manager is told nothing when the AI is set up', async () => {
  const { manager } = await setUp(workingAi);

  const { body } = await manager('GET', '/manage/ai-setup');

  assert.deepEqual(body, { problem: null });
});

test('a member cannot see the AI setup', async () => {
  const { member } = await setUp();

  const { status } = await member('GET', '/manage/ai-setup');

  assert.equal(status, 403);
});

test('a member cannot generate an answer', async () => {
  const { member, question } = await setUp(workingAi);

  const { status } = await member('POST', '/manage/questions/1/generate', { version: question.version });

  assert.equal(status, 403);
});
