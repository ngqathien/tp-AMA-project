import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canAutoAnswer, draftAlerts, hasPrivatePattern, isSupported, toCitations } from '../../src/domain/answer-rules.js';
import { article, draft, policy } from '../support/fakes.js';

test('a full answer with an exact policy quote can be sent, ignoring spacing', () => {
  const allowed = canAutoAnswer(draft(), [policy]);

  assert.equal(allowed, true);
});

for (const [problem, changes, passages = [policy]] of [
  ['an article among its passages', {}, [policy, article]],
  ['partial coverage', { coverage: 'partial' }],
  ['no coverage', { coverage: 'none' }],
  ['contradictory coverage', { coverage: 'contradictory' }],
  ['unsure coverage', { coverage: 'unsure' }],
  ['no text', { answer: ' ' }],
  ['no sources', { sources: [] }],
  ['an unknown passage', { sources: [{ passageId: 99, quote: '20 days' }] }],
  ['a changed quote', { sources: [{ passageId: 1, quote: '30 days of annual leave' }] }],
  ['an empty quote', { sources: [{ passageId: 1, quote: ' ' }] }],
  ['one real and one made-up quote', { sources: [{ passageId: 1, quote: '20 days' }, { passageId: 1, quote: 'made up' }] }],
]) {
  test(`an answer with ${problem} is not sent automatically`, () => {
    const allowed = canAutoAnswer(draft(changes), passages);

    assert.equal(allowed, false);
  });
}

for (const [name, changes, expected] of [
  ['a partial suggestion with a real quote is supported', { coverage: 'partial' }, true],
  ['a suggestion with a made-up quote is not supported', { sources: [{ passageId: 2, quote: 'made up' }] }, false],
]) {
  test(name, () => {
    const supported = isSupported(draft(changes), [policy, article]);

    assert.equal(supported, expected);
  });
}

test('a clean draft raises no alerts', () => {
  const alerts = draftAlerts(draft());

  assert.deepEqual(alerts, { sensitiveAlert: false, injectionAlert: false });
});

for (const [finding, changes, alert] of [
  ['sensitive: yes', { sensitive: 'yes' }, 'sensitiveAlert'],
  ['sensitive: unsure', { sensitive: 'unsure' }, 'sensitiveAlert'],
  ['injection: yes', { injection: 'yes' }, 'injectionAlert'],
  ['injection: unsure', { injection: 'unsure' }, 'injectionAlert'],
  ['an email address in a quote', { sources: [{ passageId: 1, quote: 'Ask anna@example.com' }] }, 'sensitiveAlert'],
]) {
  test(`a draft with ${finding} raises the ${alert}`, () => {
    const alerts = draftAlerts(draft(changes));

    assert.equal(alerts[alert], true);
  });
}

for (const [text, expected] of [
  ['Write to anna@example.com', true], ['Call +1 (555) 010-9999', true], ['Call 555-0199', true], ['Number 123-45-6789', true],
  ['Passport AB1234567', true], ['Use sk-ant-abc123def456ghi', true], ['Token a1b2c3d4e5f6a1b2c3d4e5f6a1b2', true],
  ['You get 20 days a year.', false], ['Paid on the 25th, before 9:30.', false], ['From 2026-01-01 to 2026-12-31.', false],
  ['Up to 5,000 dollars in 2026.', false], ['The office opened in 1999 and moved in 2005.', false],
]) {
  test(`"${text}" ${expected ? 'has' : 'does not have'} a private detail`, () => {
    const found = hasPrivatePattern(text);

    assert.equal(found, expected);
  });
}

test('each cited entry is kept once, without its quote', () => {
  const source = { entryId: 10, title: 'Annual leave' };

  const citations = toCitations([{ ...source, quote: 'a' }, { ...source, quote: 'b' }]);

  assert.deepEqual(citations, [source]);
});
