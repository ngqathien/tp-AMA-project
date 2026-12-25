import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api } from '../api.js';

/** Adds an entry, or edits the one named in the address. */
export function EntryForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [entry, setEntry] = useState(id ? undefined : { title: '', body: '', type: '' });
  const [working, setWorking] = useState(false);
  const [error, setError] = useState();
  const [notice, setNotice] = useState('');

  useEffect(() => { if (id) api('GET', `/manage/entries/${id}`).then(setEntry, setError); }, [id]);

  const change = ({ target }) => setEntry((current) => ({ ...current, [target.name]: target.value }));

  /** Whatever was typed stays in the form if this fails. */
  async function run(action) {
    setWorking(true);
    setError(null);
    setNotice('');
    try {
      await action();
    } catch (problem) {
      setError(problem);
    } finally {
      setWorking(false);
    }
  }

  function save(event) {
    event.preventDefault();
    run(async () => {
      const { title, body, type } = entry;
      await (id ? api('PUT', `/manage/entries/${id}`, { title, body, type }) : api('POST', '/manage/entries', { title, body, type }));
      navigate('/manage/entries');
    });
  }

  function readFile({ target }) {
    const [file] = target.files;
    target.value = ''; // So the same file can be chosen again.
    if (!file) return;
    if (entry.body.trim() && !window.confirm('Replace the text in the form with the text from this file?')) return;
    run(async () => {
      const form = new FormData();
      form.append('file', file);
      const { text } = await api('POST', '/manage/entries/read-file', form);
      setEntry((current) => ({ ...current, body: text }));
      setNotice(`This text was read from ${file.name}. Check it before you save, especially tables, columns and images. Nothing is saved yet.`);
    });
  }

  const problem = error && <p className="alert alert-danger" role="alert">{error.message}</p>;
  if (!entry) return problem ?? <p>Loading…</p>;
  return (
    <>
      <title>Policy or article – Policy Answers</title>
      <h1 className="h3 mb-3">{id ? 'Edit entry' : 'Add an entry'}</h1>
      {problem}
      <form onSubmit={save}>
        <fieldset disabled={working}>
          <div className="mb-3">
            <label className="form-label" htmlFor="title">Title</label>
            <input className="form-control" id="title" name="title" value={entry.title} onChange={change} />
          </div>
          <div className="mb-3">
            <label className="form-label" htmlFor="type">Type</label>
            <select className="form-select" id="type" name="type" value={entry.type} onChange={change} aria-describedby="type-help">
              <option value="" disabled>Choose a type</option>
              <option value="policy">Policy</option>
              <option value="article">Article</option>
            </select>
            <p id="type-help" className="form-text">
              Members can read every policy, so leave out personal and confidential information. Articles are for managers only.
            </p>
          </div>
          <div className="mb-3">
            <label className="form-label" htmlFor="file">Read from file (optional)</label>
            <input
              className="form-control" id="file" type="file" accept=".pdf,.docx,.txt,.md" onChange={readFile} aria-describedby="file-help"
            />
            <p id="file-help" className="form-text">PDF, Word (.docx), text or Markdown, up to 10 MB. The file is read on this computer and is not kept.</p>
          </div>
          <div role="status">{notice && <p className="alert alert-warning">{notice}</p>}</div>
          <div className="mb-3">
            <label className="form-label" htmlFor="body">Text</label>
            <textarea className="form-control" id="body" name="body" rows="14" value={entry.body} onChange={change} />
          </div>
          <button className="btn btn-primary me-2">{working ? 'Working…' : 'Save'}</button>
          <Link to="/manage/entries" className="btn btn-outline-secondary">Cancel</Link>
        </fieldset>
      </form>
    </>
  );
}
