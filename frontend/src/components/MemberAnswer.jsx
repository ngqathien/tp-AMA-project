import { Link } from 'react-router';
import { formatDate } from '../dates.js';

export function MemberAnswer({ question }) {
  if (!question.answer) return <p className="mb-0">No answer yet</p>;
  return (
    <>
      <p className="answer-text text-break">{question.answer}</p>
      {question.citations.length > 0 && (
        <p className="text-body-secondary mb-0">
          Based on:{' '}
          {question.citations.map(({ title, policyId }, index) => (
            <span key={index}>{index > 0 && ', '}{policyId ? <Link to={`/policies/${policyId}`}>{title}</Link> : title}</span>
          ))}
        </p>
      )}
      {question.removeAt && (
        <p className="alert alert-warning mt-3 mb-0">
          For privacy reasons, this question and its answer will be removed on {formatDate(question.removeAt)}.
        </p>
      )}
    </>
  );
}
