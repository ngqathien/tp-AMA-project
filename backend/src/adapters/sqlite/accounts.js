const COLUMNS = 'id, username, name, role, password_hash AS passwordHash';

export function createAccounts(db) {
  return {
    add({ username, name, role, passwordHash }) {
      return db
        .prepare('INSERT INTO accounts (username, name, role, password_hash) VALUES (?, ?, ?, ?)')
        .run(username, name, role, passwordHash).lastInsertRowid;
    },
    findByUsername: (username) => db.prepare(`SELECT ${COLUMNS} FROM accounts WHERE username = ?`).get(username),
  };
}
