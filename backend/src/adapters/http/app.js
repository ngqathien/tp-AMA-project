import { existsSync } from 'node:fs';
import { join } from 'node:path';
import express from 'express';
import session from 'express-session';
import { RuleError } from '../../domain/rule-error.js';
import { authRoutes } from './auth-routes.js';
import { entryRoutes } from './entry-routes.js';
import { managerRoutes } from './manager-routes.js';
import { memberRoutes } from './member-routes.js';

const STATUS_CODES = {
  invalid: 400, signed_out: 401, forbidden: 403, not_found: 404, out_of_date: 409, key_missing: 409, key_rejected: 409, key_unknown: 409,
  file_too_large: 413, file_type: 415, file_unreadable: 422,
};
const LOCAL_NAMES = ['127.0.0.1', 'localhost'];

export function createApp({ services, accounts, sessionSecret, frontendDir }) {
  const app = express();
  app.disable('x-powered-by');
  app.use(securityHeaders);
  app.use('/api', refuseOtherSites);
  // shortcut: sessions live in memory and end on restart, use a stored session when this is more than a demo
  app.use('/api', session({
    name: 'session',
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: 'strict' },
  }));

  // Before the general body reader, because entries can be much longer than its limit.
  app.use('/api/manage/entries', requireRole('manager'), entryRoutes(services));
  app.use('/api', express.json());
  app.use('/api', authRoutes({ accounts }));
  app.use('/api/manage', requireRole('manager'), managerRoutes(services));
  app.use('/api', requireRole('member'), memberRoutes(services));

  app.use(express.static(frontendDir));
  app.use((req, res) => {
    const page = join(frontendDir, 'index.html');
    if (!existsSync(page)) return res.status(503).type('text').send('Run "npm run build" first, then reload this page.');
    res.sendFile(page);
  });
  app.use(sendError);
  return app;
}

function securityHeaders(req, res, next) {
  res.set({
    'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin',
  });
  if (req.path.startsWith('/api')) res.set('Cache-Control', 'no-store');
  next();
}

function refuseOtherSites(req, res, next) {
  const refused = new RuleError('forbidden', 'This request did not come from the application.');
  // A foreign host name here means another site is pointing its own name at this computer.
  if (!LOCAL_NAMES.includes(req.hostname)) throw refused;
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    const site = req.get('Sec-Fetch-Site');
    const fromHere = site ? site === 'same-origin' : req.get('Origin') === `${req.protocol}://${req.get('Host')}`;
    if (!fromHere) throw refused;
  }
  next();
}

function requireRole(role) {
  return (req, res, next) => {
    if (!req.session.account) throw new RuleError('signed_out', 'Please sign in.');
    if (req.session.account.role !== role) throw new RuleError('forbidden', 'You do not have access to this.');
    next();
  };
}

function sendError(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error instanceof RuleError) {
    return res.status(STATUS_CODES[error.code]).json({ error: { code: error.code, message: error.message } });
  }
  if (error.status >= 400 && error.status < 500) {
    return res.status(error.status).json({ error: { code: 'invalid', message: 'The request could not be read.' } });
  }
  console.error(error);
  res.status(500).json({ error: { code: 'internal', message: 'Something went wrong. Please try again.' } });
}
