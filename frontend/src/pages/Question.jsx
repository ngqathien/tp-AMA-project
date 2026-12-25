import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { api } from '../api.js';
import { AiNote } from '../components/AiNote.jsx';
import { MemberAnswer } from '../components/MemberAnswer.jsx';

export function Question() {
  const { id } = useParams();
  const [question, setQuestion] = useState();
  const [error, setError] = useState();

  useEffect(() => { api('GET', `/questions/${id}`).then(setQuestion, setError); }, [id]);

  return (
    <>
      <title>Question – Policy Answers</title>
      <p><Link to="/questions">Back to my questions</Link></p>
      {error && <p className="alert alert-danger" role="alert">{error.message}</p>}
      {!error && !question && <p>Loading…</p>}
      {question && (
        <>
          <h1 className="h3 mb-3 text-break">{question.text}</h1>
          <AiNote />
          <MemberAnswer question={question} />
        </>
      )}
    </>
  );
}
