/**
 * What the use cases need from the outside. Adapters implement these, and tests use fakes.
 *
 * @typedef {{passageId: number, entryId: number, title: string, type: 'policy'|'article', text: string}} Passage
 * @typedef {'no'|'unsure'|'yes'} Finding
 *
 * @typedef {object} Ai  Receives only the question text and passages, never an account or another question.
 * @property {(question: string, signal: AbortSignal) => Promise<{sensitive: Finding, injection: Finding, searchWords: string[]}>} screen
 * @property {(question: string, passages: Passage[], signal: AbortSignal) => Promise<Draft>} draft
 * @property {() => void} checkSetUp  Throws AiNotSetUp when the settings are incomplete. Makes no request.
 * Both requests throw AiNotSetUp too, also when the key is refused, and any other error when the AI fails.
 *
 * @typedef {object} Draft
 * @property {'full'|'partial'|'none'|'contradictory'|'unsure'} coverage
 * @property {string} answer
 * @property {{passageId: number, quote: string}[]} sources
 * @property {Finding} sensitive
 * @property {Finding} injection
 *
 * @typedef {object} Search
 * @property {(words: string[], types: string[], limit: number) => Passage[]} find
 *
 * @typedef {object} Entries
 * @property {(entry: {id?: number, title: string, body: string, type: string}, passages: string[], updatedAt: string) => number} save
 * @property {(id: number) => object|undefined} get
 * @property {(types: string[]) => object[]} list  By title, without the text.
 * @property {(id: number) => void} remove
 *
 * @typedef {object} Questions  Reads leave out questions whose removal date has passed.
 * @property {(question: {memberId: number, text: string, createdAt: string}) => number} add
 * @property {(id: number, now: string) => object|undefined} get
 * @property {(now: string, filter: {status?: string, alert?: 'sensitive'|'injection'}) => object[]} list  Newest first.
 * @property {(memberId: number, now: string) => object[]} listByMember  Newest first.
 * @property {() => object[]} listUnfinished
 * @property {(questionId: number) => object|undefined} currentSuggestion
 * @property {(question: {id: number, version: number}, changes: object, suggestion?: {add?: object, reject?: object}) => boolean} save
 *   Saves everything together, or returns false if the question has a newer version.
 *
 * @typedef {(file: {name: string, data: Buffer}) => Promise<string>} ReadFileText
 *   Works in memory only. Throws a RuleError that explains why a file cannot be used.
 *
 * @typedef {() => string} Clock  The current time in ISO 8601 format.
 */

/** The AI cannot be used until someone fixes a setting. `reason` is `missing`, `rejected` or `unknown`, and `keyName` is the setting. */
export class AiNotSetUp extends Error {
  constructor(reason, keyName) {
    super(`AI not set up: ${keyName} is ${reason}`);
    this.reason = reason;
    this.keyName = keyName;
  }
}
