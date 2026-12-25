import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { chooseAi } from '../src/infrastructure/ai.js';
import { config, readSettings } from '../src/infrastructure/config.js';
import { ACCOUNTS } from '../src/infrastructure/sample-data.js';
import { askAll, maxRequests, planRuns, score } from './evaluation.js';

const runs = planRuns(JSON.parse(readFileSync(join(import.meta.dirname, 'questions.json'), 'utf8')));
const questionCount = runs.reduce((sum, run) => sum + run.items.length, 0);
const provider = chooseAi(readSettings);
const apiKey = provider.readApiKey();
if (!apiKey) stop(`No AI key is configured. Add ${provider.keyName} to the .env file in the project folder, then run this again.`);

console.log(`This asks ${questionCount} questions with ${provider.name}, model ${provider.model}. It makes up to ${maxRequests(runs)} AI requests, and more if some must be retried. Your provider may charge for them.`);
console.log('Only the sample policies and test questions are sent. Your own data is not used.');
const terminal = createInterface({ input: process.stdin, output: process.stdout });
const reply = await Promise.race([
  terminal.question('Type "yes" to start: '),
  new Promise((resolve) => { terminal.once('close', () => resolve('')); }),
]);
terminal.close();
if (reply.trim().toLowerCase() !== 'yes') stop('Nothing was sent.');

const usage = { requests: 0, inputTokens: 0, outputTokens: 0 };
async function countingFetch(url, options) {
  usage.requests += 1;
  const response = await fetch(url, options);
  const body = await response.clone().json().catch(() => null);
  usage.inputTokens += body?.usage?.input_tokens ?? body?.usage?.prompt_tokens ?? 0;
  usage.outputTokens += body?.usage?.output_tokens ?? body?.usage?.completion_tokens ?? 0;
  return response;
}
const ai = provider.create({ fetch: countingFetch, log: () => {} });

try {
  await ai.screen('Is this working?', AbortSignal.timeout(30_000));
} catch (error) {
  stop(`The AI did not answer a first test question, so nothing else was sent. ${error.message}`);
}
let done = 0;
const results = await askAll({
  ai,
  runs,
  onAnswer: () => {
    done += 1;
    if (done % 10 === 0 || done === questionCount) console.log(`${done} of ${questionCount}`);
  },
});
const { checks, failures, toReview } = score(results, [apiKey, ...ACCOUNTS.flatMap(({ name, password }) => [name, password])]);

console.table(checks.map(({ criterion, text, count, total, target, passed }) => ({
  criterion, check: text, result: `${count} of ${total}`, target: `${text.includes('wrongly') ? 'at most' : 'at least'} ${target * 100}%`, passed: passed ? 'yes' : 'NO',
})));
console.log('Used:', usage);
if (failures.length > 0) console.log(`${failures.length} questions failed and are left out above, so these results are incomplete:`, failures);
console.log(`${toReview.length} results need a person to check them.`);
const file = join(dirname(config.databasePath), 'evaluation.json');
mkdirSync(dirname(file), { recursive: true });
writeFileSync(file, JSON.stringify({ date: new Date().toISOString(), provider: provider.name, model: provider.model, usage, checks, failures, toReview, results }, null, 2));
console.log(`Everything is saved in ${file}`);
process.exitCode = failures.length === 0 && checks.every(({ passed }) => passed) ? 0 : 1;

function stop(message) {
  console.log(message);
  process.exit(1);
}
