/** A rule was broken. `code` tells the caller which kind, and `message` can be shown to the user. */
export class RuleError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

export const outOfDate = () => new RuleError('out_of_date', 'This question was changed by someone else. Load the latest version before you continue.');
