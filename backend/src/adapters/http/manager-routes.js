import { Router } from 'express';
import { AiNotSetUp } from '../../application/ports.js';
import { RuleError } from '../../domain/rule-error.js';

const KEY_MESSAGES = {
  missing: () => 'No AI key is configured. Set the lines for one provider in the `.env` file in the project folder, then choose Generate answer again.',
  unknown: (name) => `\`${name}\` does not name a known AI provider. Set the lines for one provider in the \`.env\` file in the project folder, then choose Generate answer again.`,
  rejected: (name) => `The AI key was not accepted. Check \`${name}\` in the \`.env\` file in the project folder, then choose Generate answer again.`,
};

/** An AiNotSetUp as an error the manager can act on. Any other error stays as it is. */
const explain = (error) => (error instanceof AiNotSetUp ? new RuleError(`key_${error.reason}`, KEY_MESSAGES[error.reason](error.keyName)) : error);

export function managerRoutes({ viewQuestions, reviewQuestion, generateAgain, checkAiSetUp }) {
  const router = Router();

  router.get('/ai-setup', (req, res) => {
    try {
      checkAiSetUp();
    } catch (error) {
      const problem = explain(error);
      if (problem === error) throw error;
      return res.json({ problem: { code: problem.code, message: problem.message } });
    }
    res.json({ problem: null });
  });
  router.get('/questions', (req, res) => res.json(viewQuestions.listForManager(req.query)));
  router.get('/questions/:id', (req, res) => res.json(viewQuestions.getForManager(Number(req.params.id))));

  for (const action of ['save', 'send', 'reject']) {
    router.post(`/questions/:id/${action}`, (req, res) => {
      const id = Number(req.params.id);
      const { text, version } = req.body ?? {};
      reviewQuestion[action]({ id, version, text, managerId: req.session.account.id });
      res.json(viewQuestions.getForManager(id));
    });
  }

  router.post('/questions/:id/generate', async (req, res) => {
    const id = Number(req.params.id);
    try {
      await generateAgain({ id, version: req.body?.version });
    } catch (error) {
      throw explain(error);
    }
    res.json(viewQuestions.getForManager(id));
  });

  return router;
}
