import { createJsonStore } from '../shared/jsonStore';

export const DAILY_CHALLENGE_STORAGE_KEY = 'dictionary-ui:daily-challenge:v1';

const isGuess = (g) => g && typeof g.text === 'string' && typeof g.correct === 'boolean';
const isState = (s) =>
  s !== null &&
  typeof s === 'object' &&
  typeof s.day === 'string' &&
  typeof s.term === 'string' &&
  Array.isArray(s.guesses) &&
  s.guesses.every(isGuess);

/**
 * `DailyChallengeRepository` adapter (#3): the latest daily challenge (its
 * day, secret word and guesses) in localStorage. Keeping the word once the
 * day starts means it does not change if the user's words change that day.
 *
 * @param {{ storage?: Storage, key?: string }} [options]
 * @returns {import('../contracts').DailyChallengeRepository}
 */
export function createLocalStorageDailyChallengeRepository({
  storage = globalThis.localStorage,
  key = DAILY_CHALLENGE_STORAGE_KEY,
} = {}) {
  const store = createJsonStore({ storage, key, fallback: () => null, validate: isState });
  return {
    async get() {
      return store.read();
    },
    async save(state) {
      store.write(state);
      return store.read();
    },
  };
}
