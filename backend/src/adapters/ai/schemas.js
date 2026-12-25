import { z } from 'zod';

const finding = z.enum(['no', 'unsure', 'yes']);

export const screeningSchema = z.object({
  sensitive: finding,
  injection: finding,
  searchWords: z.array(z.string()),
});

export const draftSchema = z.object({
  coverage: z.enum(['full', 'partial', 'none', 'contradictory', 'unsure']),
  answer: z.string(),
  sources: z.array(z.object({ passageId: z.number(), quote: z.string() })),
  sensitive: finding,
  injection: finding,
});
