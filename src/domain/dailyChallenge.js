import { KNOWN_BY_DEFAULT_RANK } from './learningPath';
import { words } from './pronunciation';
import { normalizeTerm } from './word';

/**
 * Daily challenge (#3, FR-003, US-005): one secret word a day, guessed with
 * hints that appear after each miss. The result can be shared without the word.
 *
 * @typedef {{ text: string, correct: boolean, by: 'typed'|'voice' }} Guess
 * @typedef {{ day: string, term: string, rank: number, guesses: Guess[] }} DailyChallengeState
 */

export const MAX_ATTEMPTS = 4;

/** Hints revealed after the 1st, 2nd and 3rd miss (P15). The definition and the letter blanks are always shown. */
export const HINTS = Object.freeze(['audio', 'firstLetter', 'picture']);

/** How many words above the user's starting point the secret word can come from (S4). */
export const RANGE = 400;

/**
 * Words the secret word can be: from the NGSL, in the user's frequency range and outside the words
 * they already have or know (S4). Words with a definition and letters only (no "o'clock").
 *
 * @param {import('./learningPath').VocabularyEntry[]} list  Sorted by rank.
 * @param {{ startRank?: number, exclude?: Iterable<string> }} [options]
 */
export function candidates(list, { startRank = KNOWN_BY_DEFAULT_RANK + 1, exclude = [] } = {}) {
  const excluded = new Set([...exclude].map(normalizeTerm));
  const usable = list.filter(
    (w) => w.rank > KNOWN_BY_DEFAULT_RANK && w.definition && /^[a-z]{3,}$/.test(w.term) && !excluded.has(w.term),
  );
  const from = Math.max(KNOWN_BY_DEFAULT_RANK + 1, startRank);
  const inRange = usable.filter((w) => w.rank >= from && w.rank < from + RANGE);
  if (inRange.length > 0) return inRange;
  // Near the end of the list: the closest words after the starting point, or any word left.
  const after = usable.filter((w) => w.rank >= from);
  return after.length > 0 ? after.slice(0, RANGE) : usable.slice(-RANGE);
}

/** Small stable hash (FNV-1a) so the same day always gives the same word. */
function hash(text) {
  let h = 0x811c9dc5;
  for (const char of text) {
    h ^= char.codePointAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/** The secret word of `day` ("YYYY-MM-DD") among `pool`: deterministic, `null` when the pool is empty. */
export function wordOfTheDay(day, pool) {
  if (pool.length === 0) return null;
  return pool[hash(day) % pool.length];
}

/** A new challenge for `day`. */
export const startChallenge = (day, entry) => ({ day, term: entry.term, rank: entry.rank, guesses: [] });

export const misses = (state) => state.guesses.filter((g) => !g.correct).length;
export const isSolved = (state) => state.guesses.some((g) => g.correct);
export const isFinished = (state) => isSolved(state) || state.guesses.length >= MAX_ATTEMPTS;
export const attemptsLeft = (state) => (isFinished(state) ? 0 : MAX_ATTEMPTS - state.guesses.length);

/** Hints shown so far: one more after each miss, while the challenge lasts. */
export const hintsShown = (state) => HINTS.slice(0, Math.min(misses(state), HINTS.length));

/** True when `text` is the secret word (case, spaces and punctuation do not matter). */
export const isTheWord = (text, term) => words(text).join(' ') === normalizeTerm(term);

/**
 * Adds a guess. Ignores empty guesses and guesses after the end, so a finished challenge cannot be
 * played again that day.
 *
 * @param {DailyChallengeState} state
 * @param {string} text
 * @param {'typed'|'voice'} [by]
 */
export function applyGuess(state, text, by = 'typed') {
  const clean = words(text).join(' ');
  if (!clean || isFinished(state)) return state;
  return { ...state, guesses: [...state.guesses, { text: clean, correct: isTheWord(clean, state.term), by }] };
}

/** "_ _ _ _ _", or "s _ _ _ _" once the first letter is revealed. */
export function letterPattern(term, { firstLetter = false } = {}) {
  return [...term].map((char, i) => (i === 0 && firstLetter ? char : '_')).join(' ');
}

/** Hides the secret word (and forms that start with it: "stands", "standing") inside a text. */
export function maskTerm(text, term) {
  if (!text) return text;
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return text.replace(new RegExp(`\\b${escaped}[a-z]*\\b`, 'gi'), '_____');
}

/**
 * Result to share without the word: "Daily word · Nov 19 · 2/4 🟥🟩" (P15), "X/4" when not solved.
 *
 * @param {DailyChallengeState} state
 * @param {{ url?: string }} [options]
 */
export function shareText(state, { url } = {}) {
  const date = new Date(`${state.day}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const score = isSolved(state) ? `${state.guesses.length}/${MAX_ATTEMPTS}` : `X/${MAX_ATTEMPTS}`;
  const squares = state.guesses.map((g) => (g.correct ? '🟩' : '🟥')).join('');
  return [`Daily word · ${date} · ${score} ${squares}`, url].filter(Boolean).join('\n');
}
