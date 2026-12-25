import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createGenerateAnswer } from '../../src/application/generate-answer.js';
import { AiNotSetUp } from '../../src/application/ports.js';
import { article, draft, NOW, policy, screening } from '../support/fakes.js';

/** Runs the flow once. `drafts` are returned in order, and a function is called instead. */
async function run({ screen = screening(), drafts = [], passages = [policy], question = {}, timeLimit } = {}) {
  const calls = { drafts: [], searches: [], signals: [] };
  let saved;
  const reply = (value) => (typeof value === 'function' ? value() : value);
  const generate = createGenerateAnswer({
    timeLimit,
    clock: () => NOW,
    ai: {
      screen: async (text, signal) => { calls.signals.push(signal); return reply(screen); },
      draft: async (text, given) => { calls.drafts.push(given); return reply(drafts[calls.drafts.length - 1]); },
    },
    search: {
      find(words, types, limit) {
        calls.searches.push({ words, types, limit });
        return passages.filter((passage) => types.includes(passage.type));
      },
    },
    questions: { save: (target, changes, suggestion) => { saved = { ...changes, suggestion }; return true; } },
  });
  await generate({ id: 1, version: 1, text: 'How much leave?', status: 'Created', sensitiveAlert: false, injectionAlert: false, ...question });
  return { saved, calls };
}

test('sends an auto answer from policy passages only', async () => {
  const { saved, calls } = await run({ drafts: [draft()], passages: [policy, article] });

  assert.deepEqual(calls.drafts, [[policy]]);
  assert.deepEqual(calls.searches, [{ words: ['leave'], types: ['policy'], limit: 8 }]);
  assert.deepEqual(saved, {
    status: 'Auto Answer', aiOutcome: 'answered', answerText: 'You get 20 days.',
    answerCitations: [{ entryId: 10, title: 'Annual leave' }], answeredAt: NOW, suggestion: undefined,
  });
});

test('partial policy coverage becomes a suggestion without a second request', async () => {
  const { saved, calls } = await run({ drafts: [draft({ coverage: 'partial' })] });

  assert.equal(calls.drafts.length, 1);
  assert.equal(saved.status, 'Pending for approval');
  assert.equal(saved.aiOutcome, 'ready');
  assert.equal(saved.answerText, undefined);
  assert.deepEqual(saved.suggestion.add, {
    text: 'You get 20 days.', citations: [{ entryId: 10, title: 'Annual leave', quote: '20 days of annual leave' }], createdAt: NOW,
  });
});

test('an article is only ever used for a suggestion', async () => {
  const fromArticle = draft({ sources: [{ passageId: 2, quote: 'shared calendar' }] });

  const { saved } = await run({ drafts: [fromArticle], passages: [article] });

  assert.equal(saved.status, 'Pending for approval');
  assert.equal(saved.suggestion.add.citations[0].title, 'Meeting rooms');
});

for (const [problem, options] of [
  ['nothing relevant', { passages: [] }],
  ['a made-up quote', { drafts: [draft({ sources: [{ passageId: 1, quote: 'made up' }] })] }],
]) {
  test(`${problem} gives no suggestion`, async () => {
    const { saved } = await run(options);

    assert.deepEqual(saved, { status: 'Pending for approval', aiOutcome: 'none', suggestion: undefined });
  });
}

const fail = (error) => () => { throw error; };
for (const [problem, options, outcome] of [
  ['a missing key', { screen: fail(new AiNotSetUp('missing')) }, 'not_set_up'],
  ['a failure', { drafts: [fail(new Error('down'))] }, 'failed'],
]) {
  test(`${problem} is saved as ${outcome}`, async () => {
    const { saved } = await run(options);

    assert.equal(saved.aiOutcome, outcome);
  });
}

test('a timeout stops the AI and keeps the question for a manager', async () => {
  const { saved, calls } = await run({ screen: () => new Promise(() => {}), timeLimit: 10 });

  assert.deepEqual(saved, { status: 'Pending for approval', aiOutcome: 'failed', suggestion: undefined });
  assert.equal(calls.signals[0].aborted, true);
});

test('an alert on the question stops before any search or draft, and both can apply', async () => {
  const { saved, calls } = await run({ screen: screening({ sensitive: 'yes', injection: 'unsure' }) });

  assert.deepEqual(saved, { status: 'Pending for approval', aiOutcome: 'withheld', sensitiveAlert: true, injectionAlert: true, suggestion: undefined });
  assert.deepEqual([calls.searches, calls.drafts], [[], []]);
});

const leaking = draft({ answer: 'Ask anna@example.com' });
for (const [source, options] of [
  ['policy', { drafts: [leaking] }],
  ['policy and articles', { drafts: [draft({ coverage: 'none' }), leaking], passages: [policy, article] }],
]) {
  test(`a draft from ${source} with private details is withheld`, async () => {
    const { saved } = await run(options);

    assert.equal(saved.aiOutcome, 'withheld');
    assert.equal(saved.sensitiveAlert, true);
    assert.equal(saved.suggestion, undefined);
    assert.doesNotMatch(JSON.stringify(saved), /anna/);
  });
}

test('an existing alert blocks the AI completely', async () => {
  const { saved, calls } = await run({ question: { status: 'Pending for approval', sensitiveAlert: true }, drafts: [draft()] });

  assert.equal(saved.aiOutcome, 'withheld');
  assert.equal(calls.signals.length, 0);
});
