import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assertChange, cleanAnswerText, cleanQuestionText, removalDate, STATUS } from '../../src/domain/question.js';

test('question text is trimmed', () => {
  const text = cleanQuestionText('  Hi?  ');

  assert.equal(text, 'Hi?');
});

test('question text can have 2,000 characters, not counting spaces around it', () => {
  const text = cleanQuestionText(` ${'a'.repeat(2000)} `);

  assert.equal(text.length, 2000);
});

for (const [problem, text] of [
  ['empty', ''], ['only spaces', '  \n '], ['missing', undefined], ['a number', 5], ['over 2,000 characters', 'a'.repeat(2001)],
]) {
  test(`question text that is ${problem} is refused`, () => {
    assert.throws(() => cleanQuestionText(text), { code: 'invalid' });
  });
}

test('an answer cannot be empty', () => {
  assert.throws(() => cleanAnswerText('  '), { code: 'invalid' });
});

const ALLOWED = [
  ['CREATED', 'AUTO'], ['CREATED', 'PENDING'],
  ['PENDING', 'PENDING'], ['PENDING', 'ADJUSTED'], ['PENDING', 'MANAGER'], ['PENDING', 'AUTO'],
  ['ADJUSTED', 'ADJUSTED'], ['ADJUSTED', 'MANAGER'],
];
const isAllowed = (from, to) => ALLOWED.some((pair) => pair.join() === [from, to].join());
const everyChange = Object.keys(STATUS).flatMap((from) => Object.keys(STATUS).map((to) => [from, to]));

for (const [from, to] of ALLOWED) {
  test(`the status may change from ${from} to ${to}`, () => {
    const result = assertChange(STATUS[from], STATUS[to]);

    assert.equal(result, undefined);
  });
}

for (const [from, to] of everyChange.filter((pair) => !isAllowed(...pair))) {
  test(`the status may not change from ${from} to ${to}`, () => {
    assert.throws(() => assertChange(STATUS[from], STATUS[to]), { code: 'out_of_date' });
  });
}

for (const [kind, sensitiveAlert, expected] of [
  ['a sensitive question is removed 90 days after the answer', true, '2026-04-01T10:00:00.000Z'],
  ['a question that is not sensitive is never removed', false, null],
]) {
  test(kind, () => {
    const date = removalDate({ sensitiveAlert }, '2026-01-01T10:00:00.000Z');

    assert.equal(date, expected);
  });
}
