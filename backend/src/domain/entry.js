import { RuleError } from './rule-error.js';

export const ENTRY_TYPES = ['policy', 'article'];
export const MAX_PASSAGE_LENGTH = 1200;

export function cleanEntry({ title, body, type }) {
  const clean = {
    title: typeof title === 'string' ? title.trim() : '',
    body: typeof body === 'string' ? body.trim() : '',
    type,
  };
  if (!clean.title) throw new RuleError('invalid', 'Please enter a title.');
  if (!clean.body) throw new RuleError('invalid', 'Please enter the text.');
  if (!ENTRY_TYPES.includes(type)) throw new RuleError('invalid', 'Choose policy or article.');
  return clean;
}

/** Splits text at paragraph breaks, and at spaces only when one paragraph is too long. */
export function splitIntoPassages(body) {
  const passages = [];
  let current = '';
  for (const paragraph of body.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean)) {
    for (const piece of splitLongText(paragraph)) {
      if (current && current.length + piece.length + 2 > MAX_PASSAGE_LENGTH) {
        passages.push(current);
        current = '';
      }
      current = current ? `${current}\n\n${piece}` : piece;
    }
  }
  if (current) passages.push(current);
  return passages;
}

function splitLongText(text) {
  const pieces = [];
  let rest = text;
  while (rest.length > MAX_PASSAGE_LENGTH) {
    const space = rest.lastIndexOf(' ', MAX_PASSAGE_LENGTH);
    const end = space > 0 ? space : MAX_PASSAGE_LENGTH;
    pieces.push(rest.slice(0, end).trim());
    rest = rest.slice(end).trim();
  }
  if (rest) pieces.push(rest);
  return pieces;
}
