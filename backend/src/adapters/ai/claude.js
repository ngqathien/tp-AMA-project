import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { createAi } from './ai.js';

export function createClaude({ readApiKey, model, fetch, log }) {
  async function send({ apiKey, instructions, content, schema, signal }) {
    const client = new Anthropic({ apiKey, authToken: null, maxRetries: 1, fetch });
    const reply = await client.messages.parse({
      model,
      max_tokens: 8000,
      system: instructions,
      messages: [{ role: 'user', content }],
      output_config: { effort: 'low', format: zodOutputFormat(schema) },
    }, { signal });
    if (reply.stop_reason !== 'end_turn' || !reply.parsed_output) throw new Error(`Unusable reply: ${reply.stop_reason}`);
    return reply.parsed_output;
  }

  return createAi({ readApiKey, keyName: 'ANTHROPIC_API_KEY', send, log });
}
