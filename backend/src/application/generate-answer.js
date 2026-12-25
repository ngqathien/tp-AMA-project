import { canAutoAnswer, draftAlerts, instructsAi, isFlagged, isSupported, quotedSources, toCitations } from '../domain/answer-rules.js';
import { assertChange, canGenerateAgain, STATUS } from '../domain/question.js';
import { outOfDate, RuleError } from '../domain/rule-error.js';
import { AiNotSetUp } from './ports.js';

const MAX_PASSAGES = 8;

/**
 * Runs every check on a question, then saves an auto answer, a suggestion or the reason there is none.
 * With `needsAi`, a missing or refused key is thrown as AiNotSetUp and nothing is saved.
 */
export function createGenerateAnswer({ ai, search, questions, clock, timeLimit = 30_000 }) {
  return async function generateAnswer(question, { needsAi = false } = {}) {
    const { suggestion, ...changes } = await decideInTime(question, needsAi);
    assertChange(question.status, changes.status);
    const now = clock();
    if (changes.status === STATUS.AUTO) changes.answeredAt = now;
    // If this returns false, someone changed the question meanwhile, and their version is kept.
    return questions.save(question, changes, suggestion && { add: { ...suggestion, createdAt: now } });
  };

  async function decideInTime(question, needsAi) {
    const controller = new AbortController();
    let timer;
    const timeout = new Promise((resolve, reject) => {
      timer = setTimeout(() => {
        reject(new Error('The AI took too long'));
        controller.abort();
      }, timeLimit);
    });
    try {
      return await Promise.race([decide(question, controller.signal), timeout]);
    } catch (error) {
      if (needsAi && error instanceof AiNotSetUp) throw error;
      return pending(error instanceof AiNotSetUp ? 'not_set_up' : 'failed');
    } finally {
      clearTimeout(timer);
    }
  }

  async function decide(question, signal) {
    if (question.sensitiveAlert || question.injectionAlert) return pending('withheld');

    const screening = await ai.screen(question.text, signal);
    const questionAlerts = {
      sensitiveAlert: isFlagged(screening.sensitive),
      injectionAlert: isFlagged(screening.injection),
    };
    if (hasAlert(questionAlerts)) return pending('withheld', questionAlerts);

    const policies = search.find(screening.searchWords, ['policy'], MAX_PASSAGES);
    if (hasInstructions(policies)) return pending('withheld', { injectionAlert: true });
    let draft;
    if (policies.length > 0) {
      draft = await ai.draft(question.text, policies, signal);
      const alerts = draftAlerts(draft);
      if (hasAlert(alerts)) return pending('withheld', alerts);
      if (canAutoAnswer(draft, policies)) {
        return {
          status: STATUS.AUTO,
          aiOutcome: 'answered',
          answerText: draft.answer.trim(),
          answerCitations: toCitations(quotedSources(draft, policies)),
        };
      }
    }

    let passages = search.find(screening.searchWords, ['policy', 'article'], MAX_PASSAGES);
    if (hasInstructions(passages)) return pending('withheld', { injectionAlert: true });
    if (passages.some((passage) => passage.type === 'article')) {
      draft = await ai.draft(question.text, passages, signal);
      const alerts = draftAlerts(draft);
      if (hasAlert(alerts)) return pending('withheld', alerts);
    } else {
      passages = policies; // No article adds anything, so the first draft is still the best one.
    }
    if (!draft || !isSupported(draft, passages)) return pending('none');
    return { ...pending('ready'), suggestion: { text: draft.answer.trim(), citations: quotedSources(draft, passages) } };
  }
}

/** Lets a manager repeat the checks on a waiting question that has no suggestion. */
export function createGenerateAgain({ questions, generateAnswer, clock }) {
  return async function generateAgain({ id, version }) {
    const question = questions.get(id, clock());
    if (!question) throw new RuleError('not_found', 'This question is not available.');
    if (question.version !== version || !canGenerateAgain(question)) throw outOfDate();
    if (!await generateAnswer(question, { needsAi: true })) throw outOfDate();
  };
}

const hasInstructions = (passages) => passages.some(({ title, text }) => instructsAi(`${title}\n${text}`));
const hasAlert = (alerts) => alerts.sensitiveAlert || alerts.injectionAlert;
const pending = (aiOutcome, alerts) => ({ status: STATUS.PENDING, aiOutcome, ...alerts });
