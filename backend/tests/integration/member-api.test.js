import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startApp } from '../support/app.js';
import { draft, NOW, screening } from '../support/fakes.js';

const LEAVE = 'Members get 20 days of annual leave.';

async function setUp(aiChanges = {}) {
  const app = await startApp({
    ai: {
      screen: async () => screening(aiChanges.screen),
      draft: async (question, [passage]) => draft({ sources: [{ passageId: passage.passageId, quote: '20 days' }], ...aiChanges.draft }),
    },
  });
  app.entries.save({ title: 'Annual leave', body: LEAVE, type: 'policy' }, [LEAVE], NOW);
  return { ...app, member: await app.signIn('mia') };
}

test('a question that policy answers is answered right away', async () => {
  const { member } = await setUp();

  const { status, body } = await member('POST', '/questions', { text: ' How much leave? ' });

  assert.equal(status, 201);
  assert.deepEqual(body, { id: 1, text: 'How much leave?', answer: 'You get 20 days.', citations: [{ title: 'Annual leave', policyId: 1 }], removeAt: null });
});

for (const [reason, changes] of [
  ['policy covers only a part', { draft: { coverage: 'partial' } }],
  ['the question is sensitive', { screen: { sensitive: 'yes' } }],
  ['the question is an injection', { screen: { injection: 'yes' } }],
]) {
  test(`a member is not told that there is no answer because ${reason}`, async () => {
    const { member } = await setUp(changes);

    const { body } = await member('POST', '/questions', { text: 'Why?' });

    assert.deepEqual(body, { id: 1, text: 'Why?', answer: null, citations: [], removeAt: null });
  });
}

for (const [problem, text] of [['empty', '  '], ['too long', 'a'.repeat(2001)], ['missing', undefined]]) {
  test(`a question that is ${problem} is refused and not saved`, async () => {
    const { member, questions } = await setUp();

    const { status, body } = await member('POST', '/questions', { text });

    assert.equal(status, 400);
    assert.equal(body.error.code, 'invalid');
    assert.equal(questions.list(NOW).length, 0);
  });
}

test('questions cut short by a restart are passed to managers', async () => {
  const { questions, services } = await setUp();
  const id = questions.add({ memberId: 1, text: 'Lost?', createdAt: NOW });

  services.askQuestion.recoverUnfinished();

  assert.equal(questions.get(id, NOW).status, 'Pending for approval');
  assert.equal(questions.get(id, NOW).aiOutcome, 'failed');
});

const MEMBER_FIELDS = ['answer', 'citations', 'id', 'removeAt', 'text'];

/** Mia has a sent, a saved and an unanswered question, and Max has one too. */
async function setUpQuestions() {
  const { member, signIn } = await setUp({ draft: { coverage: 'partial' } });
  const other = await signIn('max');
  const manager = await signIn('nora');
  for (const text of ['First?', 'Second?', 'Third?']) await member('POST', '/questions', { text });
  await other('POST', '/questions', { text: 'Not yours?' });
  const { body: { version } } = await manager('GET', '/manage/questions/1');
  await manager('POST', '/manage/questions/1/send', { text: 'Sent answer', version });
  const { body: second } = await manager('GET', '/manage/questions/2');
  await manager('POST', '/manage/questions/2/save', { text: 'Unsent answer', version: second.version });
  return member;
}

test('a member lists only their own questions, newest first, with no manager-only field', async () => {
  const member = await setUpQuestions();

  const { body: list } = await member('GET', '/questions');

  assert.deepEqual(list.map(({ text, answer }) => [text, answer]), [['Third?', null], ['Second?', null], ['First?', 'Sent answer']]);
  for (const question of list) assert.deepEqual(Object.keys(question).sort(), MEMBER_FIELDS);
});

for (const [kind, id] of [['answered', 1], ['saved but unsent', 2], ['unanswered', 3]]) {
  test(`a member opens their ${kind} question and sees the same as in the list`, async () => {
    const member = await setUpQuestions();
    const { body: list } = await member('GET', '/questions');

    const { body } = await member('GET', `/questions/${id}`);

    assert.deepEqual(body, list.find((question) => question.id === id));
  });
}

/** Question 1 belongs to Max. Question 2 is Mia's, is sensitive and was answered. */
async function setUpSensitive() {
  const app = await setUp({ screen: { sensitive: 'yes' } });
  const other = await app.signIn('max');
  const manager = await app.signIn('nora');
  await other('POST', '/questions', { text: 'Not yours?' });
  await app.member('POST', '/questions', { text: 'Private?' });
  const { body: { version } } = await manager('GET', '/manage/questions/2');
  await manager('POST', '/manage/questions/2/send', { text: 'Ask HR', version });
  return app;
}

test('a member sees when their answered sensitive question will be removed', async () => {
  const { member } = await setUpSensitive();

  const { body } = await member('GET', '/questions/2');

  assert.equal(body.removeAt, '2026-04-01T09:00:00.000Z');
});

test('a removed question is not in the list of the member', async () => {
  const { member, setNow } = await setUpSensitive();
  setNow('2026-04-01T09:00:00.000Z');

  const { body } = await member('GET', '/questions');

  assert.deepEqual(body, []);
});

for (const [kind, id] of [['is not theirs', 1], ['was removed', 2], ['is missing', 99], ['has an invalid id', 'abc']]) {
  test(`a question that ${kind} gets the same refusal as one that is not theirs`, async () => {
    const { member, setNow } = await setUpSensitive();
    setNow('2026-04-01T09:00:00.000Z');
    const { body: notTheirs } = await member('GET', '/questions/1');

    const { status, body } = await member('GET', `/questions/${id}`);

    assert.equal(status, 403);
    assert.deepEqual(body, notTheirs);
  });
}

async function setUpArticle() {
  const app = await setUp();
  const articleId = app.entries.save({ title: 'Rooms', body: 'Internal text', type: 'article' }, ['Internal text'], NOW);
  return { ...app, articleId };
}

test('a member lists policies but not articles', async () => {
  const { member } = await setUpArticle();

  const { body } = await member('GET', '/policies');

  assert.deepEqual(body, [{ id: 1, title: 'Annual leave', updatedAt: NOW }]);
});

test('a member reads a policy', async () => {
  const { member } = await setUpArticle();

  const { body } = await member('GET', '/policies/1');

  assert.deepEqual(body, { id: 1, title: 'Annual leave', body: LEAVE, updatedAt: NOW });
});

test('a member cannot read an article', async () => {
  const { member, articleId } = await setUpArticle();

  const { status } = await member('GET', `/policies/${articleId}`);

  assert.equal(status, 404);
});

test('an answer from an article shows its title without a link', async () => {
  const { member, questions, articleId } = await setUpArticle();
  const id = questions.add({ memberId: 1, text: 'Where?', createdAt: NOW });
  questions.save({ id, version: 1 }, { status: 'Answer by Manager', answerText: 'Here', answeredAt: NOW, answerCitations: [{ entryId: articleId, title: 'Rooms' }] });

  const { body } = await member('GET', `/questions/${id}`);

  assert.deepEqual(body.citations, [{ title: 'Rooms', policyId: null }]);
});

test('a deleted policy is gone, but the answer keeps its title', async () => {
  const { member, entries } = await setUp();
  await member('POST', '/questions', { text: 'How much leave?' });

  entries.remove(1);

  const { status } = await member('GET', '/policies/1');
  const { body } = await member('GET', '/questions/1');
  assert.equal(status, 404);
  assert.equal(body.answer, 'You get 20 days.');
  assert.deepEqual(body.citations, [{ title: 'Annual leave', policyId: null }]);
});
