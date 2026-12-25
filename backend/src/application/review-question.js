import { toCitations } from '../domain/answer-rules.js';
import { assertChange, cleanAnswerText, removalDate, STATUS } from '../domain/question.js';
import { outOfDate, RuleError } from '../domain/rule-error.js';

export function createReviewQuestion({ questions, clock }) {
  function open(id, version, nextStatus) {
    const question = questions.get(id, clock());
    if (!question) throw new RuleError('not_found', 'This question is not available.');
    if (question.version !== version) throw outOfDate();
    assertChange(question.status, nextStatus);
    return question;
  }

  function store(question, changes, suggestion) {
    if (!questions.save(question, changes, suggestion)) throw outOfDate();
  }

  const answer = (question, text) => ({
    answerText: text,
    answerCitations: toCitations(questions.currentSuggestion(question.id)?.citations ?? []),
  });

  return {
    save({ id, version, text, managerId }) {
      const clean = cleanAnswerText(text);
      const question = open(id, version, STATUS.ADJUSTED);
      store(question, { ...answer(question, clean), status: STATUS.ADJUSTED, adjustedBy: managerId, adjustedAt: clock() });
    },

    send({ id, version, text, managerId }) {
      const clean = cleanAnswerText(text);
      const question = open(id, version, STATUS.MANAGER);
      const answeredAt = clock();
      store(question, {
        ...answer(question, clean),
        status: STATUS.MANAGER,
        answeredBy: managerId,
        answeredAt,
        removeAt: removalDate(question, answeredAt),
      });
    },

    reject({ id, version, managerId }) {
      const question = open(id, version, STATUS.PENDING);
      const suggestion = questions.currentSuggestion(id);
      if (!suggestion) throw new RuleError('invalid', 'There is no suggestion to reject.');
      store(question, {}, { reject: { id: suggestion.id, by: managerId, at: clock() } });
    },
  };
}
