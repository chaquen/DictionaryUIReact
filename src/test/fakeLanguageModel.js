import { vi } from 'vitest';

/**
 * Fake `LanguageModel` (Chrome Prompt API) for tests. `answer(prompt, options)`
 * returns the raw text the model would give (a JSON string when a
 * `responseConstraint` is used); it can also return a promise or throw.
 */
export function createFakeLanguageModel({ availability = 'available', answer = () => '{}' } = {}) {
  const prompts = [];
  const session = {
    clone: vi.fn(async () => session),
    prompt: vi.fn(async (prompt, options) => {
      prompts.push({ prompt, options });
      return answer(prompt, options);
    }),
    destroy: vi.fn(),
  };
  let status = availability;
  const api = {
    availability: vi.fn(async () => status),
    create: vi.fn(async ({ monitor } = {}) => {
      monitor?.({ addEventListener: (type, listener) => type === 'downloadprogress' && listener({ loaded: 1 }) });
      if (status === 'downloadable' || status === 'downloading') status = 'available';
      return session;
    }),
    prompts,
    session,
  };
  return api;
}

/** Answers by the kind of request, recognized from the prompt. */
export const answerByKind = (answers) => (prompt) => {
  const kind = /Play Zib/.test(prompt)
    ? 'explanation'
    : /very short story/.test(prompt)
      ? 'story'
      : /A learner wrote a sentence/.test(prompt)
        ? 'sentence'
        : 'fillIn';
  const value = typeof answers[kind] === 'function' ? answers[kind](prompt) : answers[kind];
  return typeof value === 'string' ? value : JSON.stringify(value);
};
