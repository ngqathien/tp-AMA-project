import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanEntry, MAX_PASSAGE_LENGTH, splitIntoPassages } from '../../src/domain/entry.js';

test('an entry is trimmed', () => {
  const entry = cleanEntry({ title: ' Leave ', body: ' 20 days ', type: 'policy' });

  assert.deepEqual(entry, { title: 'Leave', body: '20 days', type: 'policy' });
});

for (const [problem, entry] of [
  ['a title', { title: ' ', body: 'x', type: 'policy' }],
  ['text', { title: 'x', body: '', type: 'policy' }],
  ['a known type', { title: 'x', body: 'x', type: 'memo' }],
]) {
  test(`an entry without ${problem} is refused`, () => {
    assert.throws(() => cleanEntry(entry), { code: 'invalid' });
  });
}

test('short paragraphs stay together', () => {
  const passages = splitIntoPassages('One.\n\nTwo.');

  assert.deepEqual(passages, ['One.\n\nTwo.']);
});

test('long text is split without losing words', () => {
  const words = Array.from({ length: 900 }, (_, i) => `word${i}`);
  const text = `${words.slice(0, 700).join(' ')}\n\n${words.slice(700).join(' ')}`;

  const passages = splitIntoPassages(text);

  assert.ok(passages.length > 1);
  assert.ok(passages.every((passage) => passage.length <= MAX_PASSAGE_LENGTH));
  assert.deepEqual(passages.join(' ').split(/\s+/), words);
});

test('a long word without spaces is split without losing letters', () => {
  const passages = splitIntoPassages('x'.repeat(3000));

  assert.equal(passages.join('').length, 3000);
});
