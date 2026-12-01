import { addDays } from './learningEvent';
import { normalizeTerm } from './word';

/**
 * Exercises with the user's own words (#7, FR-004) and the companion who asks
 * for explanations (#9, FR-005). Pure functions; the AI lives behind
 * `AiTutorRepository`.
 */

/** US-006: exercises need at least 3 words in the collection. */
export const MIN_WORDS = 3;

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** The word or a form that starts with it ("stand", "stands", "standing"). */
const formsOf = (term) => `\\b${escape(normalizeTerm(term))}[a-z]*\\b`;

/** True when `text` uses the word (or one of its forms). */
export const containsTerm = (text, term) => new RegExp(formsOf(term), 'i').test(text ?? '');

/**
 * Words to practise first (P16): the ones the user fails most in the review (more lapses, then
 * lower memory stability); then words never reviewed, most recent first.
 *
 * @param {string[]} savedTerms  Most recent first (as the collection lists them).
 * @param {Array<{ term: string, lapses?: number, reviews?: number, fsrsShadow?: { stability?: number } }>} cards
 */
export function pickPracticeWords(savedTerms, cards, count = savedTerms.length) {
  const byTerm = new Map(cards.map((c) => [normalizeTerm(c.term), c]));
  return savedTerms
    .map((term, recency) => {
      const card = byTerm.get(normalizeTerm(term));
      return {
        term,
        recency,
        lapses: card?.lapses ?? 0,
        reviewed: (card?.reviews ?? 0) > 0,
        stability: card?.fsrsShadow?.stability ?? Number.POSITIVE_INFINITY,
      };
    })
    .sort(
      (a, b) =>
        b.lapses - a.lapses ||
        Number(b.reviewed) - Number(a.reviewed) ||
        (a.reviewed ? a.stability - b.stability : 0) ||
        a.recency - b.recency,
    )
    .slice(0, count)
    .map((w) => w.term);
}

/**
 * Splits a text into plain parts and blanks, one blank for each use of one of `terms`.
 *
 * @returns {Array<{ text: string } | { blank: string, shown: string }>}  `blank` is the term (the answer),
 *   `shown` the form used in the text.
 */
export function blanksIn(text, terms) {
  if (terms.length === 0) return [{ text }];
  const sorted = [...terms].sort((a, b) => b.length - a.length);
  const pattern = new RegExp(sorted.map(formsOf).join('|'), 'gi');
  const parts = [];
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    if (match.index > last) parts.push({ text: text.slice(last, match.index) });
    const blank = sorted.find((t) => match[0].toLowerCase().startsWith(normalizeTerm(t)));
    parts.push({ blank, shown: match[0] });
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}

/** Companion (#9, P16): days until it asks the word again, by how well it was explained. */
export const COMPANION_INTERVAL_DAYS = Object.freeze({ weak: 1, good: 7, great: 30 });

export const COMPANION_SCORES = Object.freeze(Object.keys(COMPANION_INTERVAL_DAYS));

/** When the companion asks the word again. */
export const askAgainOn = (score, now) => addDays(now, COMPANION_INTERVAL_DAYS[score] ?? 1);

/**
 * The word the companion asks about now (US-007, "a word I already studied"):
 * 1. a word whose time to ask again has come (the oldest first);
 * 2. a word never asked that has been reviewed, the weakest first;
 * 3. any word never asked.
 * `null` when every word is scheduled for later.
 *
 * @param {Record<string, { askedAt: string, score: string, dueAt: string }>} memory
 * @param {string[]} savedTerms
 * @param {Parameters<typeof pickPracticeWords>[1]} cards
 * @param {Date} now
 * @returns {{ term: string, again: boolean } | null}
 */
export function companionWord(memory, savedTerms, cards, now) {
  const saved = new Set(savedTerms.map(normalizeTerm));
  const due = Object.entries(memory)
    .filter(([term, m]) => saved.has(term) && new Date(m.dueAt) <= now)
    .sort(([, a], [, b]) => a.dueAt.localeCompare(b.dueAt));
  if (due.length > 0) return { term: savedTerms.find((t) => normalizeTerm(t) === due[0][0]), again: true };

  const neverAsked = pickPracticeWords(
    savedTerms.filter((t) => !memory[normalizeTerm(t)]),
    cards,
  );
  const reviewed = new Set(cards.filter((c) => (c.reviews ?? 0) > 0).map((c) => normalizeTerm(c.term)));
  const term = neverAsked.find((t) => reviewed.has(normalizeTerm(t))) ?? neverAsked[0];
  return term ? { term, again: false } : null;
}

/** The earliest date the companion has a word to ask, or `null`. */
export function nextCompanionDate(memory, savedTerms) {
  const saved = new Set(savedTerms.map(normalizeTerm));
  const dates = Object.entries(memory)
    .filter(([term]) => saved.has(term))
    .map(([, m]) => m.dueAt)
    .sort();
  return dates.length > 0 ? new Date(dates[0]) : null;
}
