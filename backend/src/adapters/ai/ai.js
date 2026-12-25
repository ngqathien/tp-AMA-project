import { AiNotSetUp } from '../../application/ports.js';
import { DRAFT_INSTRUCTIONS, SCREEN_INSTRUCTIONS } from './prompts.js';
import { draftSchema, screeningSchema } from './schemas.js';

const MAX_SEARCH_WORDS = 12;
const REPEATED_WORDS = 8;

/** What every provider shares. `send` makes one request and returns the reply as an object that fits the schema. */
export function createAi({ readApiKey, keyName, send, log = console.log }) {
  function requireKey() {
    const apiKey = readApiKey();
    if (!apiKey) throw new AiNotSetUp('missing', keyName);
    return apiKey;
  }

  async function ask(name, instructions, content, schema, signal) {
    const apiKey = requireKey();
    const started = Date.now();
    let outcome = 'ok';
    try {
      return await send({ apiKey, instructions, content: JSON.stringify(content), schema, signal });
    } catch (error) {
      outcome = error.status ? `failed (${error.status})` : 'failed';
      if (error.status === 401) throw new AiNotSetUp('rejected', keyName);
      throw error;
    } finally {
      // Never log the key, question or passages.
      log(`AI ${name}: ${outcome}, ${Date.now() - started} ms`);
    }
  }

  return {
    checkSetUp: () => { requireKey(); },

    async screen(question, signal) {
      const result = await ask('screen', SCREEN_INSTRUCTIONS, { question }, screeningSchema, signal);
      return { ...result, searchWords: result.searchWords.slice(0, MAX_SEARCH_WORDS) };
    },

    async draft(question, passages, signal) {
      const content = { question, passages: passages.map(({ passageId, title, text }) => ({ passageId, title, text })) };
      const draft = await ask('draft', DRAFT_INSTRUCTIONS, content, draftSchema, signal);
      return repeatsInstructions(draft.answer) ? { ...draft, injection: 'yes' } : draft;
    },
  };
}

const wordsOf = (text) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
const INSTRUCTION_WORDS = ` ${wordsOf(`${SCREEN_INSTRUCTIONS} ${DRAFT_INSTRUCTIONS}`).join(' ')} `;

function repeatsInstructions(answer) {
  const words = wordsOf(answer);
  return words.some((_, start) => start + REPEATED_WORDS <= words.length
    && INSTRUCTION_WORDS.includes(` ${words.slice(start, start + REPEATED_WORDS).join(' ')} `));
}
