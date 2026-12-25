import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const TABLES = `
CREATE TABLE IF NOT EXISTS accounts (
  id INTEGER PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('member', 'manager')),
  password_hash TEXT NOT NULL
) STRICT;

-- AUTOINCREMENT: an id is never reused, so an old citation cannot point to a new entry.
CREATE TABLE IF NOT EXISTS entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('policy', 'article')),
  updated_at TEXT NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS passages (
  id INTEGER PRIMARY KEY,
  entry_id INTEGER NOT NULL REFERENCES entries (id) ON DELETE CASCADE,
  text TEXT NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS passages_by_entry ON passages (entry_id);
CREATE VIRTUAL TABLE IF NOT EXISTS passage_index USING fts5 (title, text, tokenize = 'porter unicode61');

CREATE TABLE IF NOT EXISTS questions (
  id INTEGER PRIMARY KEY,
  member_id INTEGER NOT NULL REFERENCES accounts (id),
  text TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Created'
    CHECK (status IN ('Created', 'Pending for approval', 'Adjusted', 'Auto Answer', 'Answer by Manager')),
  ai_outcome TEXT CHECK (ai_outcome IN ('answered', 'ready', 'none', 'failed', 'not_set_up', 'withheld')),
  sensitive_alert INTEGER NOT NULL DEFAULT 0,
  injection_alert INTEGER NOT NULL DEFAULT 0,
  answer_text TEXT,
  answer_citations TEXT NOT NULL DEFAULT '[]',
  adjusted_by INTEGER REFERENCES accounts (id),
  answered_by INTEGER REFERENCES accounts (id),
  created_at TEXT NOT NULL,
  adjusted_at TEXT,
  answered_at TEXT,
  remove_at TEXT,
  version INTEGER NOT NULL DEFAULT 1
) STRICT;
CREATE INDEX IF NOT EXISTS questions_by_member ON questions (member_id);

CREATE TABLE IF NOT EXISTS suggestions (
  id INTEGER PRIMARY KEY,
  question_id INTEGER NOT NULL REFERENCES questions (id),
  text TEXT NOT NULL,
  citations TEXT NOT NULL,
  rejected_by INTEGER REFERENCES accounts (id),
  rejected_at TEXT,
  created_at TEXT NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS suggestions_by_question ON suggestions (question_id);
`;

export function openDatabase(path) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys = ON');
  db.exec(TABLES);
  return db;
}
