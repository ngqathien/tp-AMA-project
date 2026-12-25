import { hashPassword } from '../adapters/passwords.js';
import { createAccounts } from '../adapters/sqlite/accounts.js';
import { createEntries } from '../adapters/sqlite/entries.js';
import { cleanEntry, splitIntoPassages } from '../domain/entry.js';
import { config } from './config.js';
import { openDatabase } from './database.js';
import { ACCOUNTS, ENTRIES } from './sample-data.js';

const db = openDatabase(config.databasePath);
const accounts = createAccounts(db);

if (accounts.findByUsername(ACCOUNTS[0].username)) {
  console.log('Sample data is already there. Nothing was changed. To start again, stop the application, delete the data folder and run this again.');
} else {
  const entries = createEntries(db);
  const now = new Date().toISOString();
  for (const { password, ...account } of ACCOUNTS) accounts.add({ ...account, passwordHash: hashPassword(password) });
  for (const entry of ENTRIES.map(cleanEntry)) entries.save(entry, splitIntoPassages(entry.body), now);
  console.log(`Added ${ENTRIES.length} policies and articles.`);
}
console.log('Demo sign-ins:');
console.table(ACCOUNTS.map(({ username, password, role }) => ({ username, password, role })));
