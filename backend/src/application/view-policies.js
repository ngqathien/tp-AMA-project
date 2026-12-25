import { RuleError } from '../domain/rule-error.js';

/** What members may read from the knowledge base. Articles stay out. */
export function createViewPolicies({ entries }) {
  return {
    list: () => entries.list(['policy']).map(({ id, title, updatedAt }) => ({ id, title, updatedAt })),

    get(id) {
      const entry = entries.get(id);
      if (entry?.type !== 'policy') throw new RuleError('not_found', 'This policy is no longer available.');
      return { id: entry.id, title: entry.title, body: entry.body, updatedAt: entry.updatedAt };
    },
  };
}
