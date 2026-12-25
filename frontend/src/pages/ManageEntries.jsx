import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api.js';
import { formatDate } from '../dates.js';

export function ManageEntries() {
  const [entries, setEntries] = useState();
  const [error, setError] = useState();
  const [notice, setNotice] = useState('');

  useEffect(() => { api('GET', '/manage/entries').then(setEntries, setError); }, []);

  async function remove(entry) {
    if (!window.confirm(`Delete “${entry.title}”? This cannot be undone. Answers already sent stay as they are.`)) return;
    try {
      await api('DELETE', `/manage/entries/${entry.id}`);
      setEntries((all) => all.filter(({ id }) => id !== entry.id));
      setNotice(`“${entry.title}” was deleted.`);
      setError(null);
    } catch (problem) {
      setError(problem);
    }
  }

  return (
    <>
      <title>Policies and articles – Policy Answers</title>
      <div className="d-flex flex-wrap justify-content-between gap-2 mb-3">
        <h1 className="h3 mb-0">Policies and articles</h1>
        <Link to="/manage/entries/new" className="btn btn-primary">Add an entry</Link>
      </div>
      <p>Policies can answer members automatically, and members can read them. Articles only help managers with suggestions.</p>
      {error && <p className="alert alert-danger" role="alert">{error.message}</p>}
      <p role="status">{notice}</p>
      {!entries && !error && <p>Loading…</p>}
      {entries?.length === 0 && <p>No policies or articles yet.</p>}
      <ul className="list-group">
        {entries?.map((entry) => (
          <li key={entry.id} className="list-group-item d-flex justify-content-between align-items-center gap-3">
            <div>
              <Link to={`/manage/entries/${entry.id}`} className="text-break">{entry.title}</Link>
              <div className="text-body-secondary">{entry.type === 'policy' ? 'Policy' : 'Article'}, last updated {formatDate(entry.updatedAt)}</div>
            </div>
            <button type="button" className="btn btn-outline-danger btn-sm" aria-label={`Delete ${entry.title}`} onClick={() => remove(entry)}>Delete</button>
          </li>
        ))}
      </ul>
    </>
  );
}
