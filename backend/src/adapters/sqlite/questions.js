import { inTransaction } from './transaction.js';

const COLUMNS = {
  status: 'status',
  aiOutcome: 'ai_outcome',
  sensitiveAlert: 'sensitive_alert',
  injectionAlert: 'injection_alert',
  answerText: 'answer_text',
  answerCitations: 'answer_citations',
  adjustedBy: 'adjusted_by',
  answeredBy: 'answered_by',
  adjustedAt: 'adjusted_at',
  answeredAt: 'answered_at',
  removeAt: 'remove_at',
};

const SELECT = `
  SELECT q.id, q.member_id AS memberId, a.name AS memberName, q.text, q.created_at AS createdAt, q.version,
    EXISTS (SELECT 1 FROM suggestions s WHERE s.question_id = q.id AND s.rejected_at IS NULL) AS hasSuggestion,
    ${Object.entries(COLUMNS).map(([name, column]) => `q.${column} AS ${name}`).join(', ')}
  FROM questions q JOIN accounts a ON a.id = q.member_id`;
// Every read for a person uses this, so a removed question cannot reappear anywhere.
const NOT_REMOVED = '(q.remove_at IS NULL OR q.remove_at > ?)';

const toQuestion = (row) => row && {
  ...row,
  sensitiveAlert: row.sensitiveAlert === 1,
  injectionAlert: row.injectionAlert === 1,
  hasSuggestion: row.hasSuggestion === 1,
  answerCitations: JSON.parse(row.answerCitations),
};

function toStored(value) {
  if (typeof value === 'boolean') return Number(value);
  return Array.isArray(value) ? JSON.stringify(value) : value;
}

export function createQuestions(db) {
  return {
    add: ({ memberId, text, createdAt }) =>
      db.prepare('INSERT INTO questions (member_id, text, created_at) VALUES (?, ?, ?)').run(memberId, text, createdAt).lastInsertRowid,

    get: (id, now) => toQuestion(db.prepare(`${SELECT} WHERE q.id = ? AND ${NOT_REMOVED}`).get(id, now)),

    list(now, { status, alert } = {}) {
      const where = [NOT_REMOVED];
      const values = [now];
      if (status) {
        where.push('q.status = ?');
        values.push(status);
      }
      if (alert) where.push(alert === 'sensitive' ? 'q.sensitive_alert = 1' : 'q.injection_alert = 1');
      return db.prepare(`${SELECT} WHERE ${where.join(' AND ')} ORDER BY q.id DESC`).all(...values).map(toQuestion);
    },

    listByMember: (memberId, now) =>
      db.prepare(`${SELECT} WHERE q.member_id = ? AND ${NOT_REMOVED} ORDER BY q.id DESC`).all(memberId, now).map(toQuestion),

    listUnfinished: () => db.prepare(`${SELECT} WHERE q.status = 'Created'`).all().map(toQuestion),

    currentSuggestion(questionId) {
      const row = db.prepare(`
        SELECT id, text, citations, created_at AS createdAt FROM suggestions
        WHERE question_id = ? AND rejected_at IS NULL ORDER BY id DESC LIMIT 1
      `).get(questionId);
      return row && { ...row, citations: JSON.parse(row.citations) };
    },

    save({ id, version }, changes, suggestion = {}) {
      const names = Object.keys(changes);
      const updates = names.map((name) => `${COLUMNS[name]} = ?`).concat('version = version + 1').join(', ');
      return inTransaction(db, () => {
        const { changes: saved } = db.prepare(`UPDATE questions SET ${updates} WHERE id = ? AND version = ?`)
          .run(...names.map((name) => toStored(changes[name])), id, version);
        if (saved === 0) return false;
        if (suggestion.add) {
          const { text, citations, createdAt } = suggestion.add;
          db.prepare('INSERT INTO suggestions (question_id, text, citations, created_at) VALUES (?, ?, ?, ?)')
            .run(id, text, JSON.stringify(citations), createdAt);
        }
        if (suggestion.reject) {
          const { id: suggestionId, by, at } = suggestion.reject;
          db.prepare('UPDATE suggestions SET rejected_by = ?, rejected_at = ? WHERE id = ?').run(by, at, suggestionId);
        }
        return true;
      });
    },
  };
}
