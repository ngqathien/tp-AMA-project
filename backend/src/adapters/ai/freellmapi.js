import { z } from 'zod';
import { createAi } from './ai.js';

/** FreeLLMAPI runs on this computer and passes each request to a free outside model, in the OpenAI format. */
export function createFreeLlmApi({ readApiKey, model, baseUrl, fetch = globalThis.fetch, log }) {
  async function send({ apiKey, instructions, content, schema, signal }) {
    const jsonSchema = z.toJSONSchema(schema);
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: [
          // Not every free model obeys response_format, so the instructions describe the reply too.
          { role: 'system', content: `${instructions}\n\nReply with one JSON object that fits this schema, and nothing else:\n${JSON.stringify(jsonSchema)}` },
          { role: 'user', content },
        ],
        response_format: { type: 'json_schema', json_schema: { name: 'reply', strict: true, schema: jsonSchema } },
      }),
      signal,
    });
    if (!response.ok) throw Object.assign(new Error('FreeLLMAPI refused the request'), { status: response.status });
    const [choice] = (await response.json()).choices;
    if (choice.finish_reason !== 'stop') throw new Error(`Unusable reply: ${choice.finish_reason}`);
    return schema.parse(JSON.parse(withoutFence(choice.message.content)));
  }

  return createAi({ readApiKey, keyName: 'FREELLMAPI_KEY', send, log });
}

const withoutFence = (text) => text.trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
