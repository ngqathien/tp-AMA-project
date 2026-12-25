import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startApp } from '../support/app.js';
import { draft, NOW, screening } from '../support/fakes.js';

const LATER = '2026-01-02T09:00:00.000Z';
const LEAVE = { title: 'Annual leave', body: 'Members get 20 days of annual leave.', type: 'policy' };
const MB = 1024 * 1024;

/** One saved policy, and an AI that quotes "20 days" from the first passage it gets. */
async function setUp() {
  const app = await startApp({
    ai: {
      screen: async () => screening(),
      draft: async (question, [passage]) => draft({ sources: [{ passageId: passage.passageId, quote: '20 days' }] }),
    },
  });
  const manager = await app.signIn('nora');
  await manager('POST', '/manage/entries', LEAVE);
  return { ...app, manager, member: await app.signIn('mia') };
}

function fileForm(name, content) {
  const form = new FormData();
  form.append('file', new Blob([content]), name);
  return form;
}

test('a manager adds an entry, with its spaces trimmed', async () => {
  const { manager } = await setUp();

  const { status, body } = await manager('POST', '/manage/entries', { title: ' Rooms ', body: ' Use the calendar. ', type: 'article' });

  assert.equal(status, 201);
  assert.deepEqual(body, { id: 2, title: 'Rooms', body: 'Use the calendar.', type: 'article', updatedAt: NOW });
});

test('the list shows policies and articles by title, without their text', async () => {
  const { manager } = await setUp();
  await manager('POST', '/manage/entries', { title: 'A room', body: 'Use the calendar.', type: 'article' });

  const { body } = await manager('GET', '/manage/entries');

  assert.deepEqual(body, [
    { id: 2, title: 'A room', type: 'article', updatedAt: NOW },
    { id: 1, title: 'Annual leave', type: 'policy', updatedAt: NOW },
  ]);
});

test('editing replaces the text and the updated time', async () => {
  const { manager, setNow } = await setUp();
  setNow(LATER);

  const { status, body } = await manager('PUT', '/manage/entries/1', { ...LEAVE, body: 'Members get 25 days.' });

  const { body: saved } = await manager('GET', '/manage/entries/1');
  assert.equal(status, 200);
  assert.deepEqual(body, { id: 1, ...LEAVE, body: 'Members get 25 days.', updatedAt: LATER });
  assert.deepEqual(saved, body);
});

for (const [problem, changes] of [['title', { title: ' ' }], ['text', { body: '' }], ['type', { type: 'memo' }]]) {
  test(`an entry without a valid ${problem} is refused and changes nothing`, async () => {
    const { manager } = await setUp();

    const { status, body } = await manager('PUT', '/manage/entries/1', { ...LEAVE, ...changes });

    const { body: saved } = await manager('GET', '/manage/entries/1');
    assert.equal(status, 400);
    assert.equal(body.error.code, 'invalid');
    assert.equal(saved.body, LEAVE.body);
  });
}

for (const [method, entry] of [['GET'], ['PUT', LEAVE], ['DELETE']]) {
  test(`${method} on an entry that does not exist is reported`, async () => {
    const { manager } = await setUp();

    const { status } = await manager(method, '/manage/entries/99', entry);

    assert.equal(status, 404);
  });
}

test('a new policy answers the next question', async () => {
  const { member } = await setUp();

  const { body } = await member('POST', '/questions', { text: 'How much leave?' });

  assert.equal(body.answer, 'You get 20 days.');
});

for (const [change, method, entry] of [
  ['deleted', 'DELETE'],
  ['changed to an article', 'PUT', { ...LEAVE, type: 'article' }],
  ['rewritten about something else', 'PUT', { title: 'Parking', body: 'Park behind the office.', type: 'policy' }],
]) {
  test(`a policy that was ${change} no longer answers questions`, async () => {
    const { manager, member } = await setUp();
    await manager(method, '/manage/entries/1', entry);

    const { body } = await member('POST', '/questions', { text: 'How much leave?' });

    assert.equal(body.answer, null);
  });
}

test('reading a file returns its text and saves nothing', async () => {
  const { manager } = await setUp();

  const { status, body } = await manager('POST', '/manage/entries/read-file', fileForm('new.txt', 'Thirty days'));

  const { body: list } = await manager('GET', '/manage/entries');
  assert.equal(status, 200);
  assert.deepEqual(body, { text: 'Thirty days' });
  assert.equal(list.length, 1);
});

test('a file of exactly 10 MB can be read', async () => {
  const { manager } = await setUp();

  const { status, body } = await manager('POST', '/manage/entries/read-file', fileForm('big.txt', 'a'.repeat(10 * MB)));

  assert.equal(status, 200);
  assert.equal(body.text.length, 10 * MB);
});

test('the text of the largest file can be saved', async () => {
  const { manager } = await setUp();
  const text = 'word\n'.repeat(2 * MB);

  const { status } = await manager('POST', '/manage/entries', { title: 'Big', body: text, type: 'article' });

  assert.equal(status, 201);
});

for (const [problem, form, expected, code] of [
  ['over 10 MB', () => fileForm('big.txt', 'a'.repeat(10 * MB + 1)), 413, 'file_too_large'],
  ['of the wrong type', () => fileForm('sheet.xlsx', 'text'), 415, 'file_type'],
  ['with no text', () => fileForm('empty.txt', ''), 422, 'file_unreadable'],
  ['that is missing', () => new FormData(), 400, 'invalid'],
]) {
  test(`a file ${problem} is refused`, async () => {
    const { manager } = await setUp();

    const { status, body } = await manager('POST', '/manage/entries/read-file', form());

    assert.equal(status, expected);
    assert.equal(body.error.code, code);
  });
}

for (const [method, path, entry] of [
  ['GET', ''], ['GET', '/1'], ['POST', '', LEAVE], ['PUT', '/1', LEAVE], ['DELETE', '/1'], ['POST', '/read-file', fileForm('new.txt', 'text')],
]) {
  test(`a member is refused ${method} /manage/entries${path}`, async () => {
    const { member, entries } = await setUp();

    const { status } = await member(method, `/manage/entries${path}`, entry);

    assert.equal(status, 403);
    assert.equal(entries.get(1).body, LEAVE.body);
  });
}
