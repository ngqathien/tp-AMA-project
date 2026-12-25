import { useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { api } from '../api.js';
import { AlertTags } from '../components/AlertTag.jsx';
import { GenerateAgain } from '../components/GenerateAgain.jsx';
import { StatusTag } from '../components/StatusTag.jsx';

const NO_SUGGESTION = {
  none: 'No suggestion available. Nothing relevant was found.',
  failed: 'Suggestion failed. The AI did not respond in time or had a problem.',
  not_set_up: 'AI not set up. No suggestion could be made.',
  withheld: 'The AI did not answer because of the warning on this question. Please write the answer yourself.',
  ready: 'The suggestion was rejected. Please write an answer.',
};

export function ReviewQuestion() {
  const { id } = useParams();
  const [question, setQuestion] = useState();
  const [text, setText] = useState('');
  const [working, setWorking] = useState(false);
  const [error, setError] = useState();
  const path = `/manage/questions/${id}`;

  function show(latest) {
    setQuestion(latest);
    setText(latest.answerText ?? latest.suggestion?.text ?? '');
    setError(null);
  }
  function showGenerated(latest) {
    setQuestion(latest);
    setText((typed) => (typed.trim() ? typed : latest.suggestion?.text ?? ''));
    setError(null);
  }
  const load = () => api('GET', path).then(show, setError);
  useEffect(() => { load(); }, [id]);

  async function act(action) {
    setWorking(true);
    try {
      show(await api('POST', `${path}/${action}`, { text, version: question.version }));
    } catch (problem) {
      setError(problem); // The typed text stays in the form.
    } finally {
      setWorking(false);
    }
  }

  const problem = error && (
    <div className="alert alert-danger" role="alert">
      {error.message}
      {error.code === 'out_of_date' && (
        <button type="button" className="btn btn-link alert-link py-0" onClick={load}>Load the latest version (replaces your text)</button>
      )}
    </div>
  );
  if (!question) return problem ?? <p>Loading…</p>;

  const { suggestion, status } = question;
  const open = status === 'Pending for approval' || status === 'Adjusted';
  return (
    <>
      <title>Review question – Policy Answers</title>
      {problem}
      <h1 className="h3 text-break">{question.text}</h1>
      <p><span className="text-body-secondary me-2">{question.memberName}</span><StatusTag status={status} /> <AlertTags question={question} /></p>

      {status === 'Created' && <p>The policies are still being checked. Reload this page in a moment.</p>}
      {open && !suggestion && <p className="alert alert-secondary">{NO_SUGGESTION[question.aiOutcome]}</p>}
      <div className="mb-3">
        <GenerateAgain question={question} disabled={working} onWorking={setWorking} onDone={showGenerated} onError={setError} />
      </div>
      {open && suggestion && (
        <section className="card mb-3">
          <div className="card-body">
            <h2 className="h5">AI suggestion</h2>
            <p className="answer-text text-break">{suggestion.text}</p>
            <h3 className="h6">Sources</h3>
            <ul className="mb-0">
              {suggestion.citations.map((source, index) => (
                <li key={index} className="text-break"><strong>{source.title}</strong>: “{source.quote}”</li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {open && (
        <form onSubmit={(event) => { event.preventDefault(); act('send'); }}>
          <label className="form-label" htmlFor="answer">Answer</label>
          <textarea className="form-control mb-3" id="answer" rows="6" value={text} disabled={working} onChange={(event) => setText(event.target.value)} />
          <div className="d-flex flex-wrap gap-2">
            <button className="btn btn-primary" disabled={working}>Send to member</button>
            <button type="button" className="btn btn-outline-primary" disabled={working} onClick={() => act('save')}>Save without sending</button>
            {suggestion && status === 'Pending for approval' && (
              <button type="button" className="btn btn-outline-danger" disabled={working} onClick={() => act('reject')}>Reject suggestion</button>
            )}
          </div>
        </form>
      )}
      {!open && question.answerText && (
        <section>
          <h2 className="h5">Answer</h2>
          <p className="answer-text text-break">{question.answerText}</p>
          {question.answerCitations.length > 0 && <p className="text-body-secondary">Based on: {question.answerCitations.map((citation) => citation.title).join(', ')}</p>}
        </section>
      )}
    </>
  );
}
