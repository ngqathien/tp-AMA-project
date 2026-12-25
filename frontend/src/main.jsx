import 'bootstrap/dist/css/bootstrap.min.css';
import './styles.css';
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { api } from './api.js';
import { Layout } from './components/Layout.jsx';
import { EntryForm } from './pages/EntryForm.jsx';
import { Login } from './pages/Login.jsx';
import { ManageEntries } from './pages/ManageEntries.jsx';
import { ManageQuestions } from './pages/ManageQuestions.jsx';
import { Policies } from './pages/Policies.jsx';
import { Policy } from './pages/Policy.jsx';
import { Question } from './pages/Question.jsx';
import { Questions } from './pages/Questions.jsx';
import { ReviewQuestion } from './pages/ReviewQuestion.jsx';

const HOME = { member: '/questions', manager: '/manage/questions' };

function App() {
  const [account, setAccount] = useState();
  const [error, setError] = useState();

  useEffect(() => {
    api('GET', '/me').then(setAccount, (problem) => (problem.code === 'signed_out' ? setAccount(null) : setError(problem)));
  }, []);

  if (error) return <p className="alert alert-danger m-4" role="alert">{error.message}</p>;
  if (account === undefined) return <p className="m-4">Loading…</p>;
  if (!account) {
    return (
      <Routes>
        <Route path="/login" element={<Login onSignIn={setAccount} />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }
  return (
    <Routes>
      <Route element={<Layout account={account} onSignOut={() => setAccount(null)} />}>
        {account.role === 'member' && (
          <>
            <Route path="/questions" element={<Questions />} />
            <Route path="/questions/:id" element={<Question />} />
            <Route path="/policies" element={<Policies />} />
            <Route path="/policies/:id" element={<Policy />} />
          </>
        )}
        {account.role === 'manager' && (
          <>
            <Route path="/manage/questions" element={<ManageQuestions />} />
            <Route path="/manage/questions/:id" element={<ReviewQuestion />} />
            <Route path="/manage/entries" element={<ManageEntries />} />
            <Route path="/manage/entries/new" element={<EntryForm key="new" />} />
            <Route path="/manage/entries/:id" element={<EntryForm />} />
          </>
        )}
        <Route path="*" element={<Navigate to={HOME[account.role]} replace />} />
      </Route>
    </Routes>
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
