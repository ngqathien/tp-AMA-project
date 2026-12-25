export const NOW = '2026-01-01T09:00:00.000Z';

export const policy = { passageId: 1, entryId: 10, title: 'Annual leave', type: 'policy', text: 'Members get 20 days\nof annual leave.' };
export const article = { passageId: 2, entryId: 20, title: 'Meeting rooms', type: 'article', text: 'Use the shared calendar.' };

export const screening = (changes) => ({ sensitive: 'no', injection: 'no', searchWords: ['leave'], ...changes });
export const draft = (changes) => ({
  coverage: 'full',
  answer: 'You get 20 days.',
  sources: [{ passageId: 1, quote: '20 days of annual leave' }],
  sensitive: 'no',
  injection: 'no',
  ...changes,
});
