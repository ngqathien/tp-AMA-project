import { cleanEntry, ENTRY_TYPES, splitIntoPassages } from '../domain/entry.js';
import { RuleError } from '../domain/rule-error.js';

export function createManageEntries({ entries, readFileText, clock }) {
  function get(id) {
    const entry = entries.get(id);
    if (!entry) throw new RuleError('not_found', 'This entry is no longer available.');
    return entry;
  }

  function store(id, fields) {
    const entry = cleanEntry(fields);
    return get(entries.save({ ...entry, id }, splitIntoPassages(entry.body), clock()));
  }

  return {
    list: () => entries.list(ENTRY_TYPES),
    get,
    add: (fields) => store(undefined, fields),
    edit: (id, fields) => store(get(id).id, fields),
    remove: (id) => entries.remove(get(id).id),
    /** Returns the text for the manager to check. Saves nothing. */
    readFile: readFileText,
  };
}
