import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startApp } from '../support/app.js';
import { draft, NOW, screening } from '../support/fakes.js';

async function setUp(screen) {
  const app = await startApp({
    ai: {
      screen: async () => screening({ searchWords: ['calendar'], ...screen }),
      draft: async (question, [passage]) => draft({ sources: [{ passageId: passage.passageId, quote: 'shared calendar' }] }),
    },
  });
  app.entries.save({ title: 'Rooms', body: 'x', type: 'article' }, ['Use the shared calendar.'], NOW);
  await (await app.signIn('mia'))('POST', '/questions', { text: 'How do I book a room?' });
  return app;
}

test('a manager sees the suggestion with its quotes', async () => {
  const { signIn } = await setUp();
  const manager = await signIn('nora');

  const { body } = await manager('GET', '/manage/questions/1');

  assert.equal(body.status, 'Pending for approval');
  assert.deepEqual(body.suggestion.citations, [{ entryId: 1, title: 'Rooms', quote: 'shared calendar' }]);
});

test('a manager saves an answer', async () => {
  const { signIn } = await setUp();
  const manager = await signIn('nora');
  const { body: question } = await manager('GET', '/manage/questions/1');

  const { body } = await manager('POST', '/manage/questions/1/save', { text: 'Use the calendar.', version: question.version });

  assert.equal(body.status, 'Adjusted');
});

test('a manager sends a saved answer', async () => {
  const { signIn } = await setUp();
  const manager = await signIn('nora');
  const { body: question } = await manager('GET', '/manage/questions/1');
  const { body: saved } = await manager('POST', '/manage/questions/1/save', { text: 'Use the calendar.', version: question.version });

  const { body } = await manager('POST', '/manage/questions/1/send', { text: 'Use the calendar.', version: saved.version });

  const { body: list } = await manager('GET', '/manage/questions');
  assert.equal(body.status, 'Answer by Manager');
  assert.deepEqual(list.map((item) => item.answerText), ['Use the calendar.']);
});

test('only one of two managers can send', async () => {
  const { signIn } = await setUp();
  const [nora, noah] = [await signIn('nora'), await signIn('noah')];
  const { version } = (await nora('GET', '/manage/questions/1')).body;

  const results = await Promise.all([nora, noah].map((manager, i) => manager('POST', '/manage/questions/1/send', { text: `Answer ${i}`, version })));

  assert.deepEqual(results.map((result) => result.status).sort(), [200, 409]);
});

test('rejecting clears the suggestion', async () => {
  const { signIn } = await setUp();
  const manager = await signIn('nora');

  const { body } = await manager('POST', '/manage/questions/1/reject', { version: 2 });

  assert.equal(body.suggestion, null);
  assert.equal(body.status, 'Pending for approval');
});

test('an empty answer is refused after rejecting the suggestion', async () => {
  const { signIn } = await setUp();
  const manager = await signIn('nora');
  await manager('POST', '/manage/questions/1/reject', { version: 2 });

  const { status } = await manager('POST', '/manage/questions/1/send', { text: ' ', version: 3 });

  assert.equal(status, 400);
});

test('a question that does not exist is not found', async () => {
  const { signIn } = await setUp();
  const manager = await signIn('nora');

  const { status } = await manager('GET', '/manage/questions/99');

  assert.equal(status, 404);
});

test('a sensitive question has a warning and no suggestion', async () => {
  const { signIn } = await setUp({ sensitive: 'yes' });
  const manager = await signIn('nora');

  const { body } = await manager('GET', '/manage/questions/1');

  assert.deepEqual([body.sensitiveAlert, body.suggestion], [true, null]);
});

/** A manager who answered a sensitive question, seen again at the given time. */
async function answerSensitiveQuestion(laterTime) {
  const { signIn, setNow } = await setUp({ sensitive: 'yes' });
  const manager = await signIn('nora');
  const { body } = await manager('GET', '/manage/questions/1');
  await manager('POST', '/manage/questions/1/send', { text: 'Please ask HR.', version: body.version });
  setNow(laterTime);
  return manager;
}

for (const [when, time, expected] of [
  ['can still be read just before 90 days', '2026-04-01T08:59:59.000Z', 200],
  ['cannot be read after 90 days', '2026-04-01T09:00:00.000Z', 404],
]) {
  test(`an answered sensitive question ${when}`, async () => {
    const manager = await answerSensitiveQuestion(time);

    const { status } = await manager('GET', '/manage/questions/1');

    assert.equal(status, expected);
  });
}

test('an answered sensitive question leaves the list after 90 days', async () => {
  const manager = await answerSensitiveQuestion('2026-04-01T09:00:00.000Z');

  const { body } = await manager('GET', '/manage/questions');

  assert.deepEqual(body, []);
});
