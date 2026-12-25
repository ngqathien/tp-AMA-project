import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createEntries } from '../../src/adapters/sqlite/entries.js';
import { openDatabase } from '../../src/infrastructure/database.js';

const NOW = '2026-01-01T00:00:00.000Z';
const setUp = () => createEntries(openDatabase(':memory:'));
function withThreeEntries() {
  const entries = setUp();
  entries.save({ title: 'Annual leave', body: '', type: 'policy' }, ['Members get 20 days of annual leave.'], NOW);
  entries.save({ title: 'Parking', body: '', type: 'policy' }, ['Leave the car park by 8 pm.'], NOW);
  entries.save({ title: 'Leave tips', body: '', type: 'article' }, ['Plan annual leave early.'], NOW);
  return entries;
}
const titles = (passages) => passages.map((passage) => passage.title);

for (const [name, words, types, limit, expected] of [
  ['the best match comes first, and other types are left out', ['annual leave'], ['policy'], 8, ['Annual leave', 'Parking']],
  ['a word that is nowhere finds nothing', ['zebra'], ['policy'], 8, []],
]) {
  test(name, () => {
    const entries = withThreeEntries();

    const found = entries.find(words, types, limit);

    assert.deepEqual(titles(found), expected);
  });
}

test('a search stops at the limit', () => {
  const entries = withThreeEntries();

  const found = entries.find(['leave'], ['policy', 'article'], 2);

  assert.equal(found.length, 2);
});

for (const text of ['"', 'pay" OR *', 'title:pay NEAR(', '-- ; DROP', '???', '']) {
  test(`the search text '${text}' is treated as plain text`, () => {
    const entries = setUp();
    entries.save({ title: 'Pay', body: '', type: 'policy' }, ['Salaries are paid monthly.'], NOW);

    const found = entries.find([text], ['policy'], 8);

    assert.ok(Array.isArray(found));
  });
}

test('a changed entry is found by its new text only', () => {
  const entries = setUp();
  const id = entries.save({ title: 'Remote work', body: '', type: 'policy' }, ['Two days a week.'], NOW);

  entries.save({ id, title: 'Remote work', body: '', type: 'policy' }, ['Three days per month.'], NOW);

  assert.deepEqual(entries.find(['week'], ['policy'], 8), []);
  assert.equal(entries.find(['month'], ['policy'], 8).length, 1);
});

test('a deleted entry is no longer found', () => {
  const entries = setUp();
  const id = entries.save({ title: 'Remote work', body: '', type: 'policy' }, ['Two days a week.'], NOW);
  entries.save({ id, title: 'Remote work', body: '', type: 'policy' }, ['Three days per month.'], NOW);

  entries.remove(id);

  assert.deepEqual(entries.find(['month'], ['policy'], 8), []);
});

test('the id of a deleted entry is not used again', () => {
  const entries = setUp();
  const id = entries.save({ title: 'Remote work', body: '', type: 'policy' }, ['Two days a week.'], NOW);
  entries.save({ id, title: 'Remote work', body: '', type: 'policy' }, ['Three days per month.'], NOW);
  entries.remove(id);

  const newId = entries.save({ title: 'New', body: '', type: 'policy' }, ['Text'], NOW);

  assert.notEqual(newId, id);
});
