import { createJsonStore } from '../shared/jsonStore';

export const COMPANION_STORAGE_KEY = 'dictionary-ui:companion:v1';

const isEntry = (m) => m && typeof m.askedAt === 'string' && typeof m.score === 'string' && typeof m.dueAt === 'string';

/**
 * `CompanionRepository` adapter (#9): what the companion remembers about each
 * word (last explanation score and when to ask again), in localStorage.
 *
 * @param {{ storage?: Storage, key?: string }} [options]
 * @returns {import('../contracts').CompanionRepository}
 */
export function createLocalStorageCompanionRepository({ storage = globalThis.localStorage, key = COMPANION_STORAGE_KEY } = {}) {
  const store = createJsonStore({
    storage,
    key,
    fallback: () => ({}),
    validate: (v) => v !== null && typeof v === 'object' && !Array.isArray(v),
  });
  const read = () => Object.fromEntries(Object.entries(store.read()).filter(([, m]) => isEntry(m)));
  return {
    async get() {
      return read();
    },
    async remember(term, entry) {
      store.write({ ...read(), [term]: entry });
      return read();
    },
  };
}
