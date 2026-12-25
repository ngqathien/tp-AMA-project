import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startApp } from '../support/app.js';

test('a visitor who is not signed in has no account', async () => {
  const { client } = await startApp();

  const { status } = await client()('GET', '/me');

  assert.equal(status, 401);
});

test('signing in returns the account', async () => {
  const { client, password } = await startApp();

  const { body } = await client()('POST', '/login', { username: 'mia', password });

  assert.deepEqual(body, { name: 'mia', role: 'member' });
});

test('a signed-in user can read their account', async () => {
  const { signIn } = await startApp();
  const member = await signIn('mia');

  const { body } = await member('GET', '/me');

  assert.deepEqual(body, { name: 'mia', role: 'member' });
});

test('signing out ends the session', async () => {
  const { signIn } = await startApp();
  const member = await signIn('mia');

  const { status } = await member('POST', '/logout');

  const { status: afterwards } = await member('GET', '/me');
  assert.equal(status, 204);
  assert.equal(afterwards, 401);
});

test('a wrong username gets the same reply as a wrong password', async () => {
  const { client, password } = await startApp();
  const wrongPassword = await client()('POST', '/login', { username: 'mia', password: 'wrong' });

  const wrongName = await client()('POST', '/login', { username: 'nobody', password });

  assert.equal(wrongName.status, 401);
  assert.deepEqual(wrongName, wrongPassword);
});

test('signing in without a username and password is refused', async () => {
  const { client } = await startApp();

  const { status } = await client()('POST', '/login');

  assert.equal(status, 401);
});

for (const [method, path, body] of [['GET', '/manage/questions'], ['POST', '/questions', { text: 'Hi?' }]]) {
  test(`a visitor who is not signed in is refused ${method} ${path}`, async () => {
    const { client } = await startApp();

    const { status } = await client()(method, path, body);

    assert.equal(status, 401);
  });
}

for (const [role, username, method, path, body] of [
  ['member', 'mia', 'GET', '/manage/questions'],
  ['member', 'mia', 'POST', '/manage/questions/1/send', { text: 'x', version: 1 }],
  ['manager', 'nora', 'POST', '/questions', { text: 'Hi?' }],
]) {
  test(`a ${role} is refused ${method} ${path}`, async () => {
    const { signIn } = await startApp();
    const send = await signIn(username);

    const { status } = await send(method, path, body);

    assert.equal(status, 403);
  });
}

for (const [problem, headers] of [
  ['another origin', { Origin: 'http://evil.example' }],
  ['an empty origin', { Origin: '' }],
  ['a cross-site header', { 'Sec-Fetch-Site': 'cross-site' }],
]) {
  test(`a change sent with ${problem} is refused`, async () => {
    const { signIn } = await startApp();
    const member = await signIn('mia');

    const { status } = await member('POST', '/questions', { text: 'Hi?' }, headers);

    assert.equal(status, 403);
  });
}
