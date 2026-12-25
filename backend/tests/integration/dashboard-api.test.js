import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startApp } from '../support/app.js';
import { NOW } from '../support/fakes.js';

const LATER = '2026-01-02T09:00:00.000Z';
const ONE_OF_EACH = [
  ['Created?', {}],
  ['Pending?', { status: 'Pending for approval', aiOutcome: 'withheld', sensitiveAlert: true, injectionAlert: true }],
  ['Adjusted?', { status: 'Adjusted', answerText: 'Draft', adjustedBy: 3, adjustedAt: LATER, injectionAlert: true }],
  ['Auto?', { status: 'Auto Answer', answerText: 'By AI', answeredAt: NOW }],
  ['Manager?', { status: 'Answer by Manager', answerText: 'By Nora', adjustedBy: 3, adjustedAt: NOW, answeredBy: 3, answeredAt: LATER }],
];

/** One question in each status. The first belongs to Mia and the rest to Max. */
async function setUp() {
  const app = await startApp();
  ONE_OF_EACH.forEach(([text, changes], index) => {
    const id = app.questions.add({ memberId: index === 0 ? 1 : 2, text, createdAt: NOW });
    app.questions.save({ id, version: 1 }, changes);
  });
  return app;
}

test('the dashboard lists every question with its member, status, answer, alerts and times', async () => {
  const { signIn } = await setUp();
  const manager = await signIn('nora');

  const { body } = await manager('GET', '/manage/questions');

  const rows = body.map((q) => [q.text, q.memberName, q.status, q.answerText, q.sensitiveAlert, q.injectionAlert, q.createdAt, q.adjustedAt, q.answeredAt]);
  assert.deepEqual(rows, [
    ['Manager?', 'max', 'Answer by Manager', 'By Nora', false, false, NOW, NOW, LATER],
    ['Auto?', 'max', 'Auto Answer', 'By AI', false, false, NOW, null, NOW],
    ['Adjusted?', 'max', 'Adjusted', 'Draft', false, true, NOW, LATER, null],
    ['Pending?', 'max', 'Pending for approval', null, true, true, NOW, null, null],
    ['Created?', 'mia', 'Created', null, false, false, NOW, null, null],
  ]);
});

for (const [query, expected] of [
  ['status=Created', ['Created?']],
  ['status=Pending%20for%20approval', ['Pending?']],
  ['status=Adjusted', ['Adjusted?']],
  ['status=Auto%20Answer', ['Auto?']],
  ['status=Answer%20by%20Manager', ['Manager?']],
  ['alert=sensitive', ['Pending?']],
  ['alert=injection', ['Adjusted?', 'Pending?']],
  ['status=Adjusted&alert=injection', ['Adjusted?']],
  ['status=Adjusted&alert=sensitive', []],
  ['status=&alert=', ['Manager?', 'Auto?', 'Adjusted?', 'Pending?', 'Created?']],
]) {
  test(`the dashboard filter "${query}" shows only matching questions`, async () => {
    const { signIn } = await setUp();
    const manager = await signIn('nora');

    const { body } = await manager('GET', `/manage/questions?${query}`);

    assert.deepEqual(body.map((question) => question.text), expected);
  });
}

for (const query of ['status=Unknown', 'alert=other', 'alert=constructor', 'status=Adjusted&status=Created']) {
  test(`the unknown dashboard filter "${query}" is refused`, async () => {
    const { signIn } = await setUp();
    const manager = await signIn('nora');

    const { status, body } = await manager('GET', `/manage/questions?${query}`);

    assert.equal(status, 400);
    assert.equal(body.error.code, 'invalid');
  });
}

test('a filter does not bring back a removed question', async () => {
  const { signIn, questions, setNow } = await setUp();
  questions.save({ id: 5, version: 2 }, { removeAt: LATER });
  const manager = await signIn('nora');
  setNow(LATER);

  const { body } = await manager('GET', '/manage/questions?status=Answer%20by%20Manager');

  assert.deepEqual(body, []);
});

test('a member is refused the dashboard', async () => {
  const { signIn } = await setUp();
  const member = await signIn('mia');

  const { status, body } = await member('GET', '/manage/questions?status=Created');

  assert.equal(status, 403);
  assert.equal(body.error.code, 'forbidden');
});
