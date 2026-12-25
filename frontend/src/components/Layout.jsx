import { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router';
import { api } from '../api.js';
import { KeyDialog } from './KeyDialog.jsx';

const LINKS = {
  member: [['/questions', 'My questions'], ['/policies', 'Policies']],
  manager: [['/manage/questions', 'Questions'], ['/manage/entries', 'Policies and articles']],
};

export function Layout({ account, onSignOut }) {
  const [error, setError] = useState();
  const [keyProblem, setKeyProblem] = useState();
  useEffect(() => {
    if (account.role === 'manager') api('GET', '/manage/ai-setup').then(({ problem }) => setKeyProblem(problem), setError);
  }, [account.role]);
  const signOut = () => api('POST', '/logout').then(onSignOut, setError);

  return (
    <>
      <header className="navbar navbar-expand bg-body-tertiary border-bottom">
        <div className="container flex-wrap">
          <span className="navbar-brand">Policy Answers</span>
          <nav className="navbar-nav me-auto" aria-label="Main">
            {LINKS[account.role].map(([path, label]) => <NavLink key={path} className="nav-link" to={path}>{label}</NavLink>)}
          </nav>
          <span className="navbar-text me-3">{account.name} ({account.role})</span>
          <button type="button" className="btn btn-outline-dark btn-sm" onClick={signOut}>Sign out</button>
        </div>
      </header>
      <main className="container py-4">
        {error && <p className="alert alert-danger" role="alert">{error.message}</p>}
        <Outlet />
        {keyProblem && <KeyDialog problem={keyProblem} onClose={() => setKeyProblem(null)} />}
      </main>
    </>
  );
}
