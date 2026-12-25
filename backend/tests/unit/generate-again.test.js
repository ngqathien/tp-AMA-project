import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createGenerateAnswer, createGenerateAgain } from '../../src/application/generate-answer.js';
import { AiNotSetUp } from '../../src/application/ports.js';
import { draft, NOW, policy, screening } from '../support/fakes.js';

const PENDING = { id: 1, version: 2, text: 'How much leave?', status: 'Pending for approval', sensitiveAlert: false, injectionAlert: false, hasSuggestion: false };

function setUp({ question = PENDING, screen = async () => screening(), saves = true } = {}) {
  const calls = { screens: 0, saved: [] };
  const questions = {
    get: (id) => (id === 1 ? question : undefined),
    save(target, changes) { calls.saved.push(changes); return saves; },
  };
  const generateAnswer = createGenerateAnswer({
    questions,
    clock: () => NOW,
    ai: { screen: () => { calls.screens += 1; return screen(); }, draft: async () => draft() },
    search: { find: () => [policy] },
  });
  return { generateAgain: createGenerateAgain({ questions, generateAnswer, clock: () => NOW }), calls };
}

test('generating again runs the full check and can end in an auto answer', async () => {
  const { generateAgain, calls } = setUp();

  await generateAgain({ id: 1, version: 2 });

  assert.equal(calls.screens, 1);
  assert.equal(calls.saved[0].status, 'Auto Answer');
});

for (const reason of ['missing', 'rejected']) {
  test(`a ${reason} key changes nothing and is reported`, async () => {
    const { generateAgain, calls } = setUp({ screen: async () => { throw new AiNotSetUp(reason); } });

    await assert.rejects(generateAgain({ id: 1, version: 2 }), { reason });
    assert.deepEqual(calls.saved, []);
  });
}

test('another AI failure is saved so the manager can see it', async () => {
  const { generateAgain, calls } = setUp({ screen: async () => { throw new Error('down'); } });

  await generateAgain({ id: 1, version: 2 });

  assert.deepEqual(calls.saved, [{ status: 'Pending for approval', aiOutcome: 'failed' }]);
});

for (const [reason, changes] of [
  ['has a suggestion', { hasSuggestion: true }],
  ['has a sensitive data alert', { sensitiveAlert: true }],
  ['has an injection alert', { injectionAlert: true }],
  ['is still being checked', { status: 'Created' }],
  ['was adjusted', { status: 'Adjusted' }],
  ['was answered automatically', { status: 'Auto Answer' }],
  ['was answered by a manager', { status: 'Answer by Manager' }],
  ['has a newer version', { version: 3 }],
]) {
  test(`a question that ${reason} is refused before the AI is used`, async () => {
    const { generateAgain, calls } = setUp({ question: { ...PENDING, ...changes } });

    await assert.rejects(generateAgain({ id: 1, version: 2 }), { code: 'out_of_date' });
    assert.equal(calls.screens, 0);
  });
}

test('a missing question is refused', async () => {
  const { generateAgain } = setUp();

  await assert.rejects(generateAgain({ id: 2, version: 2 }), { code: 'not_found' });
});

test('a change made by a manager meanwhile is reported', async () => {
  const { generateAgain } = setUp({ saves: false });

  await assert.rejects(generateAgain({ id: 1, version: 2 }), { code: 'out_of_date' });
});
