import { cleanQuestionText, STATUS } from '../domain/question.js';

export function createAskQuestion({ questions, generateAnswer, clock }) {
  return {
    /** Saves the question before using the AI, so it is never lost. */
    async ask(memberId, text) {
      const id = questions.add({ memberId, text: cleanQuestionText(text), createdAt: clock() });
      await generateAnswer(questions.get(id, clock()));
      return questions.get(id, clock());
    },

    /** Passes on questions whose check was cut short when the application last stopped. */
    recoverUnfinished() {
      for (const question of questions.listUnfinished()) {
        questions.save(question, { status: STATUS.PENDING, aiOutcome: 'failed' });
      }
    },
  };
}
