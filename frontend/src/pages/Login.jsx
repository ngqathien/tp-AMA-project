import { useState } from 'react';
import { api } from '../api.js';

export function Login({ onSignIn }) {
  const [error, setError] = useState();

  function submit(event) {
    event.preventDefault();
    setError(null);
    api('POST', '/login', Object.fromEntries(new FormData(event.target))).then(onSignIn, setError);
  }

  return (
    <main className="container py-5 col-md-5 col-lg-4">
      <title>Sign in – Policy Answers</title>
      <h1 className="h3 mb-3">Sign in to Policy Answers</h1>
      {error && <p className="alert alert-danger" role="alert">{error.message}</p>}
      <form onSubmit={submit}>
        <label className="form-label" htmlFor="username">Username</label>
        <input className="form-control mb-3" id="username" name="username" autoComplete="username" required autoFocus />
        <label className="form-label" htmlFor="password">Password</label>
        <input className="form-control mb-3" id="password" name="password" type="password" autoComplete="current-password" required />
        <button className="btn btn-primary">Sign in</button>
      </form>
    </main>
  );
}
