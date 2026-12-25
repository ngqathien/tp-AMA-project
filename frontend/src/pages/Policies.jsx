import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api.js';
import { formatDate } from '../dates.js';

export function Policies() {
  const [policies, setPolicies] = useState();
  const [error, setError] = useState();

  useEffect(() => { api('GET', '/policies').then(setPolicies, setError); }, []);

  if (error) return <p className="alert alert-danger" role="alert">{error.message}</p>;
  if (!policies) return <p>Loading…</p>;
  return (
    <>
      <title>Policies – Policy Answers</title>
      <h1 className="h3 mb-3">Policies</h1>
      {policies.length === 0 && <p>No policies yet.</p>}
      <ul className="list-group">
        {policies.map((policy) => (
          <li key={policy.id} className="list-group-item">
            <Link to={`/policies/${policy.id}`} className="d-block text-break">{policy.title}</Link>
            <span className="text-body-secondary">Last updated {formatDate(policy.updatedAt)}</span>
          </li>
        ))}
      </ul>
    </>
  );
}
