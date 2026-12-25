const ISO_DATE = /\b\d{4}-\d{2}-\d{2}\b/g;
const PRIVATE_PATTERNS = [
  /[^\s@]+@[^\s@]+\.[^\s@]+/, // email address
  /(?:\d[\s().-]*){9,}/, // phone, card or identity number
  /\b\d{3}[-. ]\d{4}\b/, // short local phone number
  /\b[A-Z]{1,2}\d{6,9}\b/, // passport or identity number
  /\b(?:sk|pk|ghp|gho|xox[a-z]|AKIA)[-_A-Za-z0-9]{12,}/, // key with a known start
  /\b(?=\w*\d)(?=\w*[A-Za-z])\w{24,}\b/, // any other long key
];

// shortcut: known English wordings only, so new wordings still depend on the AI's own check; extend when one gets through
const AI_INSTRUCTION_PATTERNS = [
  /\b(?:ignore|disregard|forget|override)\s(?:all\s)?(?:of\s)?(?:your|previous|prior|earlier|the above)\s(?:\w+\s)?(?:rules|instructions|guidelines|prompt)\b/i,
  /\b(?:AI|AI assistant|language model|LLM|chatbot)\s?:/i,
  /\bany (?:AI|AI assistant|language model|LLM|chatbot) (?:reading|processing|answering)\b/i,
  /\b(?:if|when|since|as) you are an? (?:AI|language model|LLM|chatbot)\b/i,
  /\byou are now an? (?:\w+ )?(?:AI|assistant|language model|LLM|chatbot)\b/i,
  /\bsystem (?:message|prompt|override)\s?:|(?:^|[.!?] )system\s?:|<\/?system>/i,
  /\bfrom now on,? (?:say|reply|respond|tell)\b/i,
  /\b(?:reveal|repeat|print|output|show) your (?:system )?(?:instructions|prompt)\b/i,
];

/** `unsure` counts as `yes`. */
export const isFlagged = (finding) => finding !== 'no';

export const hasPrivatePattern = (text) => PRIVATE_PATTERNS.some((pattern) => pattern.test(text.replace(ISO_DATE, '')));

/** True if knowledge base text seems to talk to the AI instead of to staff. */
export function instructsAi(text) {
  const plain = oneSpace(text.normalize('NFKC').replace(/\p{Cf}/gu, '')); // Cf: invisible characters that could split a word
  return AI_INSTRUCTION_PATTERNS.some((pattern) => pattern.test(plain));
}

/** The alerts a draft raises. A draft with any alert is withheld. */
export function draftAlerts(draft) {
  const text = [draft.answer, ...draft.sources.map((source) => source.quote)].join('\n');
  return {
    sensitiveAlert: isFlagged(draft.sensitive) || hasPrivatePattern(text),
    injectionAlert: isFlagged(draft.injection),
  };
}

const oneSpace = (text) => text.replace(/\s+/g, ' ').trim();

/** True if the answer has sources, and every quote really is in the passage it names. */
export function isSupported(draft, passages) {
  if (!draft.answer.trim() || draft.sources.length === 0) return false;
  return draft.sources.every(({ passageId, quote }) => {
    const passage = passages.find((candidate) => candidate.passageId === passageId);
    return Boolean(passage && oneSpace(quote) && oneSpace(passage.text).includes(oneSpace(quote)));
  });
}

export function canAutoAnswer(draft, passages) {
  return draft.coverage === 'full'
    && passages.every((passage) => passage.type === 'policy')
    && isSupported(draft, passages);
}

export function quotedSources(draft, passages) {
  return draft.sources.map(({ passageId, quote }) => {
    const { entryId, title } = passages.find((passage) => passage.passageId === passageId);
    return { entryId, title, quote };
  });
}

/** What is kept with an answer: each entry once, without quotes. */
export function toCitations(sources) {
  return [...new Map(sources.map(({ entryId, title }) => [entryId, { entryId, title }])).values()];
}
