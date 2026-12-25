import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAccounts } from '../../src/adapters/sqlite/accounts.js';
import { createQuestions } from '../../src/adapters/sqlite/questions.js';
import { openDatabase } from '../../src/infrastructure/database.js';

const NOW = '2026-01-01T00:00:00.000Z';

function setUp() {
  const db = openDatabase(':memory:');
  const memberId = createAccounts(db).add({ username: 'm', name: 'Mia', role: 'member', passwordHash: 'x' });
  const questions = createQuestions(db);
  const id = questions.add({ memberId, text: 'Why?', createdAt: NOW });
  return { db, questions, id };
}

test('stores a question with its changes', () => {
  const { questions, id } = setUp();

  const saved = questions.save({ id, version: 1 }, { status: 'Pending for approval', aiOutcome: 'none', sensitiveAlert: true, answerCitations: [{ entryId: 1, title: 'A' }] });

  const question = questions.get(id, NOW);
  assert.ok(saved);
  assert.equal(question.memberName, 'Mia');
  assert.equal(question.sensitiveAlert, true);
  assert.equal(question.injectionAlert, false);
  assert.deepEqual(question.answerCitations, [{ entryId: 1, title: 'A' }]);
  assert.equal(question.version, 2);
});

test('an out-of-date change saves nothing, including its suggestion', () => {
  const { questions, id } = setUp();
  const suggestion = { add: { text: 'Because', citations: [], createdAt: NOW } };
  const firstSaved = questions.save({ id, version: 1 }, { answerText: 'first' });

  const secondSaved = questions.save({ id, version: 1 }, { answerText: 'second' }, suggestion);

  assert.ok(firstSaved);
  assert.equal(secondSaved, false);
  assert.equal(questions.get(id, NOW).answerText, 'first');
  assert.equal(questions.currentSuggestion(id), undefined);
});

test('a rejected suggestion is kept but is no longer current', () => {
  const { db, questions, id } = setUp();
  questions.save({ id, version: 1 }, {}, { add: { text: 'Because', citations: [], createdAt: NOW } });
  const suggestion = questions.currentSuggestion(id);

  questions.save({ id, version: 2 }, {}, { reject: { id: suggestion.id, by: 1, at: NOW } });

  assert.equal(questions.currentSuggestion(id), undefined);
  assert.equal(db.prepare('SELECT text FROM suggestions').get().text, 'Because');
});

test('a question with a removal date disappears from every read on that date, but stays stored', () => {
  const { db, questions, id } = setUp();

  questions.save({ id, version: 1 }, { removeAt: '2026-04-01T00:00:00.000Z' });

  assert.ok(questions.get(id, '2026-03-31T23:59:59.999Z'));
  assert.equal(questions.get(id, '2026-04-01T00:00:00.000Z'), undefined);
  assert.deepEqual(questions.list('2026-04-01T00:00:00.000Z'), []);
  assert.equal(db.prepare('SELECT count(*) AS n FROM questions').get().n, 1);
});
