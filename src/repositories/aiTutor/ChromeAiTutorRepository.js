import { COMPANION_SCORES, containsTerm } from '../../domain/practice';

/** Session options; `availability()` must be called with the same ones. */
export const AI_TUTOR_OPTIONS = Object.freeze({
  expectedInputs: [{ type: 'text', languages: ['en'] }],
  expectedOutputs: [{ type: 'text', languages: ['en'] }],
});

const SYSTEM_PROMPT =
  'You are a friendly English tutor for Spanish-speaking learners at a beginner level (A2). ' +
  'Always write in simple, natural English. Never translate into Spanish.';

export const SENTENCE_VERDICTS = Object.freeze(['correct', 'almost', 'incorrect']);

const object = (properties) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
const text = { type: 'string' };

/** JSON Schemas for `responseConstraint`: the model can only answer in these shapes. */
export const SCHEMAS = Object.freeze({
  fillIn: object({ sentence: text }),
  sentence: object({ verdict: { type: 'string', enum: [...SENTENCE_VERDICTS] }, corrected: text, explanation: text }),
  story: object({ title: text, story: text }),
  explanation: object({ score: { type: 'string', enum: [...COMPANION_SCORES] }, reply: text, tip: text }),
  escapeLine: object({ line: text }),
});

/** The escape room's command schema depends on the choices available at that moment. */
export const commandSchema = (choices) => object({ choice: { type: 'string', enum: [...choices.map((c) => c.id), 'none'] } });

export const PROMPTS = Object.freeze({
  fillIn: ({ term, definition }) =>
    `Write one short, natural English sentence (8 to 15 words) that uses the word "${term}" with this meaning: ` +
    `${definition}. The sentence must make the meaning clear from the context. Use the word exactly once.`,
  sentence: ({ term, definition, sentence }) =>
    `A learner wrote a sentence to practise the word "${term}" (meaning: ${definition}).\n` +
    `Sentence: "${sentence}"\n` +
    'verdict: "correct" if the sentence is correct and uses the word with that meaning; "almost" if the word is used ' +
    'well but there are small grammar or spelling mistakes; "incorrect" if the word is used with another meaning or ' +
    'the sentence does not make sense. corrected: the sentence with the mistakes fixed (the same sentence if it is ' +
    'correct). explanation: one or two short sentences for the learner about what is right or what to fix.',
  story: ({ terms }) =>
    `Write a very short story (60 to 90 words) in simple English for a beginner. Use each of these words at least ` +
    `once: ${terms.map((t) => `"${t}"`).join(', ')}. Give it a short title.`,
  explanation: ({ term, definition, explanation }) =>
    `Play Zib, a curious alien who is learning English on Earth. A learner is explaining the word "${term}" to Zib ` +
    `(its real meaning: ${definition}).\n` +
    `Learner's explanation: "${explanation}"\n` +
    'score: "great" if the explanation is correct, clear and in the learner\'s own words; "good" if it is mostly ' +
    'correct but vague or incomplete; "weak" if it is wrong, unclear, only repeats the word or is not in English. ' +
    'reply: what Zib answers, in one or two short, friendly sentences, as the alien. ' +
    'tip: one short sentence telling the learner how to make the explanation better.',
  command: ({ command, object: target, choices }) =>
    `In a text adventure, a learner of English is in a crashed spaceship${target ? ` and is looking at the ${target}` : ''}.\n` +
    `The learner wrote: "${command}"\n` +
    `Which of these actions does the learner want to do?\n${choices.map((c) => `- ${c.id}: ${c.description}`).join('\n')}\n` +
    'choice: the id of the action, or "none" if the text does not ask for any of them.',
  escapeLine: ({ situation, words }) =>
    'Play Zib, a small, friendly alien whose spaceship crashed on Earth. A learner is helping you to fly home.\n' +
    `Situation: ${situation}\n` +
    'line: what Zib says now, in one or two short, simple sentences, as the alien. Do not add new objects or steps.' +
    (words.length ? ` If it sounds natural, use one of these words the learner is studying: ${words.map((w) => `"${w}"`).join(', ')}.` : ''),
});

const TIMEOUT = Symbol('timeout');

/** The player waits for the escape room's command, so it gets a much shorter limit. */
export const COMMAND_TIMEOUT_MS = 15000;
const withTimeout = (promise, ms) =>
  Promise.race([promise, new Promise((resolve) => setTimeout(() => resolve(TIMEOUT), ms))]);

const isText = (v) => typeof v === 'string' && v.trim().length > 0;

/**
 * `AiTutorRepository` adapter (#7, #9, P2) for Chrome's built-in AI (Gemini
 * Nano through the Prompt API): everything runs on the device. Answers are
 * constrained with JSON Schemas (`responseConstraint`) and checked before
 * they reach the UI. Results never throw: `{ status: 'ok', … }` or
 * `{ status: 'error', code: 'unavailable'|'failed'|'invalid'|'timeout' }`.
 *
 * The model is downloaded once; `prepare()` starts the download and must be
 * called from a click.
 *
 * @param {{ api?: typeof globalThis.LanguageModel, timeoutMs?: number }} [options]  `api` is injectable for tests.
 * @returns {import('../contracts').AiTutorRepository}
 */
export function createChromeAiTutorRepository({ api = globalThis.LanguageModel, timeoutMs = 60000 } = {}) {
  let base = null;

  function session(monitor) {
    if (!base) {
      base = api
        .create({
          ...AI_TUTOR_OPTIONS,
          initialPrompts: [{ role: 'system', content: SYSTEM_PROMPT }],
          ...(monitor ? { monitor } : {}),
        })
        .catch((error) => {
          base = null;
          throw error;
        });
    }
    return base;
  }

  async function availability() {
    if (!api?.availability) return 'unavailable';
    const status = await withTimeout(
      api.availability(AI_TUTOR_OPTIONS).catch(() => 'unavailable'),
      5000,
    );
    return status === TIMEOUT ? 'unavailable' : status;
  }

  /** One question in a fresh copy of the session, so answers do not depend on earlier ones. */
  async function ask(prompt, schema, isValid, ms = timeoutMs) {
    if ((await availability()) !== 'available') return { status: 'error', code: 'unavailable' };
    let fork = null;
    try {
      fork = await (await session()).clone();
      const raw = await withTimeout(fork.prompt(prompt, { responseConstraint: schema }), ms);
      if (raw === TIMEOUT) return { status: 'error', code: 'timeout' };
      const value = JSON.parse(raw);
      return isValid(value) ? { status: 'ok', value } : { status: 'error', code: 'invalid' };
    } catch (error) {
      return { status: 'error', code: error instanceof SyntaxError ? 'invalid' : 'failed' };
    } finally {
      fork?.destroy?.();
    }
  }

  /** Asks again once when the answer is not usable (e.g. the sentence forgot the word). */
  async function askTwice(...args) {
    const first = await ask(...args);
    return first.status === 'error' && first.code === 'invalid' ? ask(...args) : first;
  }

  return {
    availability,

    async prepare({ onProgress } = {}) {
      if (!api?.create) return { status: 'error', code: 'unavailable' };
      try {
        await session((m) => m.addEventListener('downloadprogress', (e) => onProgress?.(e.loaded)));
        return { status: 'ok' };
      } catch {
        return { status: 'error', code: 'failed' };
      }
    },

    async fillInSentence({ term, definition }) {
      const result = await askTwice(
        PROMPTS.fillIn({ term, definition }),
        SCHEMAS.fillIn,
        (v) => isText(v?.sentence) && containsTerm(v.sentence, term),
      );
      return result.status === 'ok' ? { status: 'ok', sentence: result.value.sentence.trim() } : result;
    },

    async checkSentence({ term, definition, sentence }) {
      const result = await ask(
        PROMPTS.sentence({ term, definition, sentence }),
        SCHEMAS.sentence,
        (v) => SENTENCE_VERDICTS.includes(v?.verdict) && isText(v.corrected) && isText(v.explanation),
      );
      return result.status === 'ok' ? { status: 'ok', ...result.value } : result;
    },

    async writeStory({ terms }) {
      const result = await askTwice(
        PROMPTS.story({ terms }),
        SCHEMAS.story,
        (v) => isText(v?.story) && isText(v.title) && terms.filter((t) => containsTerm(v.story, t)).length >= 2,
      );
      if (result.status !== 'ok') return result;
      const { title, story } = result.value;
      return { status: 'ok', title: title.trim(), story: story.trim(), terms: terms.filter((t) => containsTerm(story, t)) };
    },

    async checkExplanation({ term, definition, explanation }) {
      const result = await ask(
        PROMPTS.explanation({ term, definition, explanation }),
        SCHEMAS.explanation,
        (v) => COMPANION_SCORES.includes(v?.score) && isText(v.reply) && isText(v.tip),
      );
      return result.status === 'ok' ? { status: 'ok', ...result.value } : result;
    },

    async interpretCommand({ command, object: target = null, choices }) {
      const ids = choices.map((c) => c.id);
      const result = await ask(
        PROMPTS.command({ command, object: target, choices }),
        commandSchema(choices),
        (v) => v?.choice === 'none' || ids.includes(v?.choice),
        Math.min(COMMAND_TIMEOUT_MS, timeoutMs),
      );
      return result.status === 'ok' ? { status: 'ok', choice: result.value.choice } : result;
    },

    async escapeLine({ situation, words = [] }) {
      const result = await ask(PROMPTS.escapeLine({ situation, words }), SCHEMAS.escapeLine, (v) => isText(v?.line));
      return result.status === 'ok' ? { status: 'ok', line: result.value.line.trim() } : result;
    },
  };
}

/** `AiTutorRepository` for browsers without on-device AI (P2): every idea that needs it is hidden. */
export function createUnavailableAiTutorRepository() {
  const unavailable = async () => ({ status: 'error', code: 'unavailable' });
  return {
    availability: async () => 'unavailable',
    prepare: unavailable,
    fillInSentence: unavailable,
    checkSentence: unavailable,
    writeStory: unavailable,
    checkExplanation: unavailable,
    interpretCommand: unavailable,
    escapeLine: unavailable,
  };
}
