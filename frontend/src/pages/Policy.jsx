import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { api } from '../api.js';
import { formatDate } from '../dates.js';

export function Policy() {
  const { id } = useParams();
  const [policy, setPolicy] = useState();
  const [error, setError] = useState();

  useEffect(() => { api('GET', `/policies/${id}`).then(setPolicy, setError); }, [id]);

  return (
    <>
      <title>Policy – Policy Answers</title>
      <p><Link to="/policies">All policies</Link></p>
      {error && <p className="alert alert-danger" role="alert">{error.message}</p>}
      {!error && !policy && <p>Loading…</p>}
      {policy && (
        <>
          <h1 className="h3 text-break">{policy.title}</h1>
          <p className="text-body-secondary">Last updated {formatDate(policy.updatedAt)}</p>
          <p className="answer-text text-break">{policy.body}</p>
        </>
      )}
    </>
  );
}
