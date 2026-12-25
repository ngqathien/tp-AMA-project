import { inTransaction } from './transaction.js';

export function createEntries(db) {
  function removePassages(entryId) {
    db.prepare('DELETE FROM passage_index WHERE rowid IN (SELECT id FROM passages WHERE entry_id = ?)').run(entryId);
    db.prepare('DELETE FROM passages WHERE entry_id = ?').run(entryId);
  }

  return {
    save({ id, title, body, type }, passages, updatedAt) {
      return inTransaction(db, () => {
        let entryId = id;
        if (entryId) {
          db.prepare('UPDATE entries SET title = ?, body = ?, type = ?, updated_at = ? WHERE id = ?')
            .run(title, body, type, updatedAt, entryId);
          removePassages(entryId);
        } else {
          entryId = db.prepare('INSERT INTO entries (title, body, type, updated_at) VALUES (?, ?, ?, ?)')
            .run(title, body, type, updatedAt).lastInsertRowid;
        }
        for (const text of passages) {
          const passageId = db.prepare('INSERT INTO passages (entry_id, text) VALUES (?, ?)').run(entryId, text).lastInsertRowid;
          db.prepare('INSERT INTO passage_index (rowid, title, text) VALUES (?, ?, ?)').run(passageId, title, text);
        }
        return entryId;
      });
    },

    get: (id) => db.prepare('SELECT id, title, body, type, updated_at AS updatedAt FROM entries WHERE id = ?').get(id),

    list: (types) => db.prepare(`
      SELECT id, title, type, updated_at AS updatedAt FROM entries
      WHERE type IN (SELECT value FROM json_each(?)) ORDER BY title COLLATE NOCASE
    `).all(JSON.stringify(types)),

    remove(id) {
      inTransaction(db, () => {
        removePassages(id);
        db.prepare('DELETE FROM entries WHERE id = ?').run(id);
      });
    },

    /** Best matches first. A passage matches if it has any of the words. */
    find(words, types, limit) {
      const plainWords = new Set(words.join(' ').toLowerCase().match(/[\p{L}\p{N}]+/gu));
      if (plainWords.size === 0) return [];
      return db.prepare(`
        SELECT p.id AS passageId, e.id AS entryId, e.title, e.type, p.text
        FROM passage_index
        JOIN passages p ON p.id = passage_index.rowid
        JOIN entries e ON e.id = p.entry_id
        WHERE passage_index MATCH ? AND e.type IN (SELECT value FROM json_each(?))
        ORDER BY bm25(passage_index) LIMIT ?
      `).all([...plainWords].map((word) => `"${word}"`).join(' OR '), JSON.stringify(types), limit);
    },
  };
}
