import express, { Router } from 'express';
import multer from 'multer';
import { RuleError } from '../../domain/rule-error.js';

const MAX_FILE_MB = 10;
// Room for the text of the largest file, which grows a little when sent as JSON.
const MAX_ENTRY_SIZE = '20mb';

// Kept in memory only, so there is no copy to clean up.
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_FILE_MB * 1024 * 1024, files: 1 } }).single('file');

export function entryRoutes({ manageEntries }) {
  const router = Router();
  router.use(express.json({ limit: MAX_ENTRY_SIZE }));

  router.get('/', (req, res) => res.json(manageEntries.list()));
  router.get('/:id', (req, res) => res.json(manageEntries.get(Number(req.params.id))));
  router.post('/', (req, res) => res.status(201).json(manageEntries.add(req.body ?? {})));
  router.put('/:id', (req, res) => res.json(manageEntries.edit(Number(req.params.id), req.body ?? {})));
  router.delete('/:id', (req, res) => {
    manageEntries.remove(Number(req.params.id));
    res.status(204).end();
  });

  router.post('/read-file', receiveFile, async (req, res) => {
    if (!req.file) throw new RuleError('invalid', 'Choose a file.');
    res.json({ text: await manageEntries.readFile({ name: req.file.originalname, data: req.file.buffer }) });
  });

  return router;
}

function receiveFile(req, res, next) {
  upload(req, res, (error) => {
    if (!error) return next();
    if (error.code === 'LIMIT_FILE_SIZE') {
      return next(new RuleError('file_too_large', `This file is over the ${MAX_FILE_MB} MB limit. Choose a smaller PDF, Word (.docx), text (.txt) or Markdown (.md) file.`));
    }
    next(new RuleError('invalid', 'The file could not be received. Please try again.'));
  });
}
