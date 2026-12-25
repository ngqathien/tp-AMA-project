import { canGenerateAgain, STATUS } from '../domain/question.js';
import { RuleError } from '../domain/rule-error.js';

const ALERTS = ['sensitive', 'injection'];
const toManagerView = (question) => ({ ...question, canGenerateAgain: canGenerateAgain(question) });
const VISIBLE_TO_MEMBER = [STATUS.AUTO, STATUS.MANAGER];

export function createViewQuestions({ questions, entries, clock }) {
  return {
    /** An empty filter shows everything. */
    listForManager({ status, alert }) {
      if (status && !Object.values(STATUS).includes(status)) throw new RuleError('invalid', 'Choose a status from the list.');
      if (alert && !ALERTS.includes(alert)) throw new RuleError('invalid', 'Choose an alert from the list.');
      return questions.list(clock(), { status, alert }).map(toManagerView);
    },

    getForManager(id) {
      const question = questions.get(id, clock());
      if (!question) throw new RuleError('not_found', 'This question is not available.');
      return { ...toManagerView(question), suggestion: questions.currentSuggestion(id) ?? null };
    },

    listForMember: (memberId) => questions.listByMember(memberId, clock()).map(toMemberView),

    getForMember(id, memberId) {
      const question = questions.get(id, clock());
      // One refusal for every case, so a member cannot learn which questions exist.
      if (question?.memberId !== memberId) throw new RuleError('forbidden', 'You do not have access to this question.');
      return toMemberView(question);
    },

    toMemberView,
  };

  /** The only fields a member may receive. Status, alerts, suggestions and unsent answers stay out. */
  function toMemberView(question) {
    const answered = VISIBLE_TO_MEMBER.includes(question.status);
    return {
      id: question.id,
      text: question.text,
      answer: answered ? question.answerText : null,
      citations: answered ? question.answerCitations.map(toMemberCitation) : [],
      removeAt: question.removeAt,
    };
  }

  function toMemberCitation({ entryId, title }) {
    return { title, policyId: entries.get(entryId)?.type === 'policy' ? entryId : null };
  }
}
