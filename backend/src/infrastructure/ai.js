import { createClaude } from '../adapters/ai/claude.js';
import { createFreeLlmApi } from '../adapters/ai/freellmapi.js';
import { AiNotSetUp } from '../application/ports.js';

const PROVIDERS = {
  claude: { create: createClaude, model: 'claude-opus-5-6', keyName: 'ANTHROPIC_API_KEY' },
  freellmapi: { create: createFreeLlmApi, model: 'auto', keyName: 'FREELLMAPI_KEY' },
};

/** The AI chosen by AI_PROVIDER, or Claude if that is empty. */
export function chooseAi(readSettings) {
  const { AI_PROVIDER, AI_MODEL, FREELLMAPI_URL } = readSettings();
  const name = AI_PROVIDER || 'claude';
  if (!Object.hasOwn(PROVIDERS, name)) throw new AiNotSetUp('unknown', 'AI_PROVIDER');
  const { create, keyName, model: defaultModel } = PROVIDERS[name];
  const model = AI_MODEL || defaultModel;
  const readApiKey = () => readSettings()[keyName]?.trim();
  return {
    name,
    model,
    keyName,
    readApiKey,
    create: (options) => create({ readApiKey, model, baseUrl: FREELLMAPI_URL || 'http://127.0.0.1:31415/v1', ...options }),
  };
}

/** Chooses the AI again for every request, so the application starts without one and new settings need no restart. */
export function createCurrentAi(readSettings) {
  const current = () => chooseAi(readSettings).create();
  return {
    checkSetUp: () => current().checkSetUp(),
    screen: (...given) => current().screen(...given),
    draft: (...given) => current().draft(...given),
  };
}
