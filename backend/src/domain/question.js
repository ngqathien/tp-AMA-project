import { RuleError } from './rule-error.js';

export const STATUS = {
  CREATED: 'Created',
  PENDING: 'Pending for approval',
  ADJUSTED: 'Adjusted',
  AUTO: 'Auto Answer',
  MANAGER: 'Answer by Manager',
};

export const MAX_QUESTION_LENGTH = 2000;
const DAYS_KEPT_WHEN_SENSITIVE = 90;

const CHANGES = {
  [STATUS.CREATED]: [STATUS.AUTO, STATUS.PENDING],
  [STATUS.PENDING]: [STATUS.PENDING, STATUS.ADJUSTED, STATUS.MANAGER, STATUS.AUTO],
  [STATUS.ADJUSTED]: [STATUS.ADJUSTED, STATUS.MANAGER],
  [STATUS.AUTO]: [],
  [STATUS.MANAGER]: [],
};

export function assertChange(from, to) {
  if (!CHANGES[from]?.includes(to)) {
    throw new RuleError('out_of_date', `This question is "${from}", so it can no longer be changed this way.`);
  }
}

/** An alert means the AI must not answer, and a suggestion must be rejected first. */
export const canGenerateAgain = (question) =>
  question.status === STATUS.PENDING && !question.hasSuggestion && !question.sensitiveAlert && !question.injectionAlert;

export function cleanQuestionText(text) {
  const clean = typeof text === 'string' ? text.trim() : '';
  if (!clean) throw new RuleError('invalid', 'Please type a question.');
  if (clean.length > MAX_QUESTION_LENGTH) {
    throw new RuleError('invalid', `Questions can have up to ${MAX_QUESTION_LENGTH} characters. Yours has ${clean.length}.`);
  }
  return clean;
}

export function cleanAnswerText(text) {
  const clean = typeof text === 'string' ? text.trim() : '';
  if (!clean) throw new RuleError('invalid', 'The answer cannot be empty.');
  return clean;
}

/** When an answered question disappears, or null if it is kept. */
export function removalDate(question, answeredAt) {
  if (!question.sensitiveAlert) return null;
  const date = new Date(answeredAt);
  date.setUTCDate(date.getUTCDate() + DAYS_KEPT_WHEN_SENSITIVE);
  return date.toISOString();
}
