import { readFileText } from '../adapters/files/file-reader.js';
import { createEntries } from '../adapters/sqlite/entries.js';
import { createQuestions } from '../adapters/sqlite/questions.js';
import { createAskQuestion } from '../application/ask-question.js';
import { createGenerateAgain, createGenerateAnswer } from '../application/generate-answer.js';
import { createManageEntries } from '../application/manage-entries.js';
import { createReviewQuestion } from '../application/review-question.js';
import { createViewPolicies } from '../application/view-policies.js';
import { createViewQuestions } from '../application/view-questions.js';

/** Connects the use cases to storage and the AI. */
export function createServices({ db, ai, clock }) {
  const entries = createEntries(db);
  const questions = createQuestions(db);
  const generateAnswer = createGenerateAnswer({ ai, search: entries, questions, clock });
  return {
    askQuestion: createAskQuestion({ questions, generateAnswer, clock }),
    checkAiSetUp: () => ai.checkSetUp(),
    generateAgain: createGenerateAgain({ questions, generateAnswer, clock }),
    manageEntries: createManageEntries({ entries, readFileText, clock }),
    reviewQuestion: createReviewQuestion({ questions, clock }),
    viewPolicies: createViewPolicies({ entries }),
    viewQuestions: createViewQuestions({ questions, entries, clock }),
  };
}
