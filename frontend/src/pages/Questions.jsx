import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api.js';
import { AiNote } from '../components/AiNote.jsx';
import { MemberAnswer } from '../components/MemberAnswer.jsx';

const MAX_LENGTH = 2000;

export function Questions() {
  const [text, setText] = useState('');
  const [working, setWorking] = useState(false);
  const [error, setError] = useState();
  const [sent, setSent] = useState();
  const [questions, setQuestions] = useState();
  const length = text.trim().length;

  useEffect(() => { api('GET', '/questions').then(setQuestions, setError); }, []);

  async function submit(event) {
    event.preventDefault();
    setWorking(true);
    setError(null);
    setSent(null);
    try {
      setSent(await api('POST', '/questions', { text }));
      setText('');
      setQuestions(await api('GET', '/questions'));
    } catch (problem) {
      setError(problem);
    } finally {
      setWorking(false);
    }
  }

  return (
    <>
      <title>My questions – Policy Answers</title>
      <h1 className="h3 mb-3">Ask a question</h1>
      <AiNote />
      {error && <p className="alert alert-danger" role="alert">{error.message}</p>}
      <form onSubmit={submit} className="mb-4">
        <label className="form-label" htmlFor="text">Your question</label>
        <textarea
          className="form-control" id="text" rows="4" value={text} disabled={working}
          onChange={(event) => setText(event.target.value)} aria-describedby="length"
        />
        <p id="length" className={length > MAX_LENGTH ? 'form-text text-danger' : 'form-text'}>
          {length} of {MAX_LENGTH} characters
        </p>
        <button className="btn btn-primary" disabled={working}>{working ? 'Checking the policies…' : 'Send'}</button>
      </form>
      <p role="status">
        {sent && (sent.answer ? 'Your question has been answered below.' : 'Your question was sent. A manager will reply to it.')}
      </p>

      <h2 className="h4 mb-3">My questions</h2>
      {!questions && !error && <p>Loading…</p>}
      {questions?.length === 0 && <p>You have not asked any questions yet.</p>}
      {questions?.map((question) => (
        <section key={question.id} className="card mb-3">
          <div className="card-body">
            <h3 className="h5 text-break"><Link to={`/questions/${question.id}`}>{question.text}</Link></h3>
            <MemberAnswer question={question} />
          </div>
        </section>
      ))}
    </>
  );
}
