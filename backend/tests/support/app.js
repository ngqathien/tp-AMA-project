import { after } from 'node:test';
import { createApp } from '../../src/adapters/http/app.js';
import { hashPassword } from '../../src/adapters/passwords.js';
import { createAccounts } from '../../src/adapters/sqlite/accounts.js';
import { createEntries } from '../../src/adapters/sqlite/entries.js';
import { createQuestions } from '../../src/adapters/sqlite/questions.js';
import { openDatabase } from '../../src/infrastructure/database.js';
import { createServices } from '../../src/infrastructure/services.js';
import { NOW } from './fakes.js';

const PASSWORD = 'test-password';
const passwordHash = hashPassword(PASSWORD);

/** Starts the real application with an empty in-memory database and a fake AI. */
export async function startApp({ ai } = {}) {
  const db = openDatabase(':memory:');
  const accounts = createAccounts(db);
  for (const [username, role] of [['mia', 'member'], ['max', 'member'], ['nora', 'manager'], ['noah', 'manager']]) {
    accounts.add({ username, name: username, role, passwordHash });
  }
  let now = NOW;
  const services = createServices({ db, ai, clock: () => now });
  const app = createApp({ services, accounts, sessionSecret: 'test', frontendDir: '/nowhere' });
  const server = await new Promise((resolve) => {
    const listening = app.listen(0, '127.0.0.1', () => resolve(listening));
  });
  after(() => server.close());
  const origin = `http://127.0.0.1:${server.address().port}`;

  function client() {
    let cookie = '';
    return async function send(method, path, body, headers = {}) {
      const isForm = body instanceof FormData;
      const response = await fetch(`${origin}/api${path}`, {
        method,
        headers: { Origin: origin, Cookie: cookie, ...(!isForm && { 'Content-Type': 'application/json' }), ...headers },
        body: isForm ? body : body && JSON.stringify(body),
      });
      cookie = response.headers.get('set-cookie')?.split(';')[0] ?? cookie;
      const text = await response.text();
      return { status: response.status, body: text ? JSON.parse(text) : null };
    };
  }

  async function signIn(username) {
    const send = client();
    await send('POST', '/login', { username, password: PASSWORD });
    return send;
  }

  return {
    client, signIn, password: PASSWORD, services,
    entries: createEntries(db),
    questions: createQuestions(db),
    setNow: (time) => { now = time; },
  };
}
