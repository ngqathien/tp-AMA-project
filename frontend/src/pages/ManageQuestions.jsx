import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { api } from '../api.js';
import { AlertTags } from '../components/AlertTag.jsx';
import { GenerateAgain } from '../components/GenerateAgain.jsx';
import { STATUSES, StatusTag } from '../components/StatusTag.jsx';
import { formatTime } from '../dates.js';

const NO_SUGGESTION = { none: 'No suggestion available', failed: 'Suggestion failed', not_set_up: 'AI not set up' };
const ALERTS = [['sensitive', 'Sensitive Data Warning'], ['injection', 'Prompt Injection Warning']];

export function ManageQuestions() {
  // Kept in the address, so the filters are still there after reviewing a question.
  const [filters, setFilters] = useSearchParams();
  const [questions, setQuestions] = useState();
  const [error, setError] = useState();
  const [working, setWorking] = useState(false);
  const [actionError, setActionError] = useState();
  const [notice, setNotice] = useState('');
  const query = filters.toString();

  useEffect(() => {
    let current = true; // A slow reply for an earlier filter must not replace a newer one.
    api('GET', `/manage/questions?${query}`).then(
      (found) => { if (current) { setQuestions(found); setError(null); } },
      (problem) => { if (current) setError(problem); },
    );
    return () => { current = false; };
  }, [query]);

  function choose(event) {
    const next = new URLSearchParams(filters);
    if (event.target.value) next.set(event.target.name, event.target.value);
    else next.delete(event.target.name);
    setFilters(next, { replace: true });
  }

  function update(changed) {
    setQuestions((all) => all.map((question) => (question.id === changed.id ? changed : question)));
    setActionError(null);
    setNotice(`Checked again: “${changed.text}” is now ${changed.status}.`);
  }

  return (
    <>
      <title>Questions – Policy Answers</title>
      <h1 className="h3 mb-3">Questions</h1>
      <div className="row g-3 mb-3">
        <div className="col-sm-4">
          <label className="form-label" htmlFor="status">Status</label>
          <select className="form-select" id="status" name="status" value={filters.get('status') ?? ''} onChange={choose}>
            <option value="">All statuses</option>
            {STATUSES.map((status) => <option key={status}>{status}</option>)}
          </select>
        </div>
        <div className="col-sm-4">
          <label className="form-label" htmlFor="alert">Alert</label>
          <select className="form-select" id="alert" name="alert" value={filters.get('alert') ?? ''} onChange={choose}>
            <option value="">With or without alerts</option>
            {ALERTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
      </div>

      {actionError && <p className="alert alert-danger" role="alert">{actionError.message}</p>}
      <p role="status">{notice}</p>
      {error && <p className="alert alert-danger" role="alert">{error.message}</p>}
      {!error && !questions && <p>Loading…</p>}
      {!error && questions && (
        <>
          <p role="status">{questions.length === 1 ? '1 question' : `${questions.length} questions`}</p>
          {questions.length > 0 && <QuestionTable questions={questions} working={working} onWorking={setWorking} onDone={update} onError={setActionError} />}
        </>
      )}
    </>
  );
}

function QuestionTable({ questions, working, ...actions }) {
  return (
    <div className="table-responsive">
      <table className="table align-top">
        <thead>
          <tr>
            {['Question and answer', 'Member', 'Status', 'Created', 'Adjusted', 'Answered'].map((name) => <th key={name} scope="col">{name}</th>)}
          </tr>
        </thead>
        <tbody>
          {questions.map((question) => (
            <tr key={question.id}>
              <td className="question-cell text-break">
                <Link to={`/manage/questions/${question.id}`}>{question.text}</Link>
                {question.answerText && (
                  <p className="answer-text mb-0">
                    {!question.answeredAt && <span className="text-body-secondary">Not sent yet: </span>}
                    {question.answerText}
                  </p>
                )}
              </td>
              <td>{question.memberName}</td>
              <td>
                <StatusTag status={question.status} /> <AlertTags question={question} />
                {question.status === 'Pending for approval' && !question.hasSuggestion && (
                  <p className="text-body-secondary mb-1">{NO_SUGGESTION[question.aiOutcome]}</p>
                )}
                <GenerateAgain question={question} disabled={working} {...actions} />
              </td>
              <td>{formatTime(question.createdAt)}</td>
              <td>{question.adjustedAt && formatTime(question.adjustedAt)}</td>
              <td>{question.answeredAt && formatTime(question.answeredAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
