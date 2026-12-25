import { randomBytes } from 'node:crypto';
import { createApp } from '../adapters/http/app.js';
import { createAccounts } from '../adapters/sqlite/accounts.js';
import { createCurrentAi } from './ai.js';
import { config, readSettings } from './config.js';
import { openDatabase } from './database.js';
import { createServices } from './services.js';

const db = openDatabase(config.databasePath);
const services = createServices({
  db,
  ai: createCurrentAi(readSettings),
  clock: () => new Date().toISOString(),
});
services.askQuestion.recoverUnfinished();

const app = createApp({
  services,
  accounts: createAccounts(db),
  sessionSecret: randomBytes(32).toString('hex'),
  frontendDir: config.frontendDir,
});
// This computer only. The demo has not had the security review that network use needs.
app.listen(config.port, '127.0.0.1', (error) => {
  if (error) throw error;
  console.log(`Open http://127.0.0.1:${config.port}`);
});
