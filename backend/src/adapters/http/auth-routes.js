import { Router } from 'express';
import { RuleError } from '../../domain/rule-error.js';
import { hashPassword, passwordMatches } from '../passwords.js';

// Checked when the username is unknown, so both failures take the same time.
const UNKNOWN_ACCOUNT = { passwordHash: hashPassword('unknown') };

export function authRoutes({ accounts }) {
  const router = Router();

  router.post('/login', (req, res, next) => {
    const { username, password } = req.body ?? {};
    const account = accounts.findByUsername(String(username ?? ''));
    const matches = passwordMatches(String(password ?? ''), (account ?? UNKNOWN_ACCOUNT).passwordHash);
    if (!account || !matches) throw new RuleError('signed_out', 'The username or password is not correct.');
    req.session.regenerate((error) => {
      if (error) return next(error);
      req.session.account = { id: account.id, name: account.name, role: account.role };
      res.json({ name: account.name, role: account.role });
    });
  });

  router.get('/me', (req, res) => {
    if (!req.session.account) throw new RuleError('signed_out', 'Please sign in.');
    const { name, role } = req.session.account;
    res.json({ name, role });
  });

  router.post('/logout', (req, res, next) => {
    req.session.destroy((error) => (error ? next(error) : res.status(204).end()));
  });

  return router;
}
