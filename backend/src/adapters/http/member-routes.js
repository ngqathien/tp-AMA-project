import { Router } from 'express';

export function memberRoutes({ askQuestion, viewQuestions, viewPolicies }) {
  const router = Router();

  router.get('/questions', (req, res) => res.json(viewQuestions.listForMember(req.session.account.id)));
  router.get('/questions/:id', (req, res) => {
    res.json(viewQuestions.getForMember(Number(req.params.id), req.session.account.id));
  });
  router.get('/policies', (req, res) => res.json(viewPolicies.list()));
  router.get('/policies/:id', (req, res) => res.json(viewPolicies.get(Number(req.params.id))));

  router.post('/questions', async (req, res) => {
    const question = await askQuestion.ask(req.session.account.id, req.body?.text);
    res.status(201).json(viewQuestions.toMemberView(question));
  });

  return router;
}
