import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createReviewQuestion } from '../../src/application/review-question.js';
import { NOW } from '../support/fakes.js';

const SUGGESTION = { id: 7, text: 'Suggested', citations: [{ entryId: 10, title: 'Annual leave', quote: '20 days' }] };

function setUp(changes = {}, suggestion = SUGGESTION) {
  let question = { id: 1, version: 3, status: 'Pending for approval', sensitiveAlert: false, ...changes };
  let current = suggestion;
  const review = createReviewQuestion({
    clock: () => NOW,
    questions: {
      get: (id) => (id === 1 ? question : undefined),
      currentSuggestion: () => current,
      save(target, updates, { reject } = {}) {
        question = { ...question, ...updates, version: question.version + 1 };
        if (reject) current = undefined;
        return true;
      },
    },
  });
  const act = (action, extra) => review[action]({ id: 1, version: question.version, text: ' Answer ', managerId: 5, ...extra });
  return { act, question: () => question };
}

test('saving keeps the answer unsent', () => {
  const { act, question } = setUp();

  act('save');

  assert.equal(question().status, 'Adjusted');
  assert.deepEqual([question().answerText, question().adjustedBy, question().adjustedAt, question().answeredAt], ['Answer', 5, NOW, undefined]);
});

test('sending finishes a saved answer', () => {
  const { act, question } = setUp();
  act('save');

  act('send', { text: 'Final' });

  assert.equal(question().status, 'Answer by Manager');
  assert.deepEqual([question().answerText, question().answeredBy, question().answeredAt, question().removeAt], ['Final', 5, NOW, null]);
});

test('a sent answer cannot be sent again', () => {
  const { act } = setUp();
  act('save');
  act('send', { text: 'Final' });

  assert.throws(() => act('send'), { code: 'out_of_date' });
});

test('sources come from the suggestion', () => {
  const { act, question } = setUp();

  act('send');

  assert.deepEqual(question().answerCitations, [{ entryId: 10, title: 'Annual leave' }]);
});

test('rejecting a suggestion keeps the question pending', () => {
  const { act, question } = setUp();

  act('reject');

  assert.equal(question().status, 'Pending for approval');
});

test('an answer sent after the suggestion is rejected has no sources', () => {
  const { act, question } = setUp();
  act('reject');

  act('send');

  assert.deepEqual(question().answerCitations, []);
});

for (const action of ['save', 'send']) {
  test(`${action} refuses empty text`, () => {
    const { act } = setUp();

    assert.throws(() => act(action, { text: ' ' }), { code: 'invalid' });
  });

  test(`${action} refuses a question that is still being checked`, () => {
    const { act } = setUp({ status: 'Created' });

    assert.throws(() => act(action), { code: 'out_of_date' });
  });
}

for (const action of ['save', 'send', 'reject']) {
  test(`${action} refuses an old version`, () => {
    const { act } = setUp();

    assert.throws(() => act(action, { version: 2 }), { code: 'out_of_date' });
  });

  test(`${action} refuses a question that was answered automatically`, () => {
    const { act } = setUp({ status: 'Auto Answer' });

    assert.throws(() => act(action), { code: 'out_of_date' });
  });

  test(`${action} refuses a missing question`, () => {
    const { act } = setUp();

    assert.throws(() => act(action, { id: 2 }), { code: 'not_found' });
  });
}

test('reject refuses a question without a suggestion', () => {
  const { act } = setUp({}, null);

  assert.throws(() => act('reject'), { code: 'invalid' });
});

test('an answered sensitive question gets a removal date 90 days later', () => {
  const { act, question } = setUp({ sensitiveAlert: true }, null);

  act('send');

  assert.equal(question().removeAt, '2026-04-01T09:00:00.000Z');
});
