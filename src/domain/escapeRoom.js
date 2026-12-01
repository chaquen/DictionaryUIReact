/**
 * Escape room (#16, FR-007, US-003): a short scripted room solved by writing
 * what to do in English. The rules here decide whether the player moves on;
 * the on-device AI only helps to understand other ways of saying it and adds
 * Zib's comments (it never decides alone).
 *
 * Pure functions over a scenario (`src/data/escapeRoom/*.json`) and a state.
 *
 * @typedef {{ done: string[], moves: number, hints: number, misses: number }} RoomState
 * @typedef {{ kind: 'step', stepId: string, objectId: string }
 *   | { kind: 'look', objectId: string|null }
 *   | { kind: 'talk' }
 *   | { kind: 'unknown', objectId: string|null }} Interpretation
 * @typedef {string | { id: string, vars?: object, suffix?: string }} HelpRef  A key of the help catalog (FR-017).
 * @typedef {{ type: 'done'|'locked'|'dark'|'already'|'look'|'hint'|'unknown', text: string, zib?: string, stepId?: string,
 *   help: HelpRef[], zibHelp?: string }} RoomResult  `help` translates `text`, `zibHelp` translates `zib`.
 */

/** Key of a room text in the help catalogs: `room.<scenario id>.<path>`. */
export const roomKey = (scenario, path) => `room.${scenario.id}.${path}`;

/** @returns {RoomState} */
export const startRoom = () => ({ done: [], moves: 0, hints: 0, misses: 0 });

const lastStep = (scenario) => scenario.steps[scenario.steps.length - 1];
const isDone = (state, stepId) => state.done.includes(stepId);
const canDo = (state, step) => step.requires.every((id) => isDone(state, id));

/** The room is solved when its last step is done. */
export const isEscaped = (scenario, state) => isDone(state, lastStep(scenario).id);

/** Until the first step (the light), nothing else can be seen. */
export const isDark = (scenario, state) => !isDone(state, scenario.steps[0].id);

/** The step the player should do next (for hints and for the AI). */
export const nextStep = (scenario, state) => scenario.steps.find((s) => !isDone(state, s.id) && canDo(state, s)) ?? null;

/** Objects the player can see (in the dark, only the first step's object and Zib). */
export const visibleObjects = (scenario, state) =>
  isDark(scenario, state)
    ? scenario.objects.filter((o) => o.id === scenario.steps[0].object || o.id === 'zib')
    : scenario.objects;

/** What the object looks like now and its help key (it changes after its step is done). */
function looks(scenario, state, objectId) {
  const object = scenario.objects.find((o) => o.id === objectId);
  if (!object) return { text: '', key: null };
  const after = Object.entries(object.after ?? {}).filter(([stepId]) => isDone(state, stepId));
  if (after.length === 0) return { text: object.description, key: roomKey(scenario, `object.${objectId}`) };
  const [stepId, text] = after[after.length - 1];
  return { text, key: roomKey(scenario, `object.${objectId}.after.${stepId}`) };
}

/** What the object looks like now (it changes after its step is done). */
export const describe = (scenario, state, objectId) => looks(scenario, state, objectId).text;

/** Help key of what the object looks like now. */
export const describeKey = (scenario, state, objectId) => looks(scenario, state, objectId).key;

const tokensOf = (text) =>
  text
    .toLowerCase()
    .replace(/[^a-z\s']/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

/** Same word or a simple inflection: open → opens, opened, opening; push → pushes. */
const sameWord = (token, word) => token === word || new RegExp(`^${word}(s|es|ed|d|ing)$`).test(token);

/**
 * Whether the text says the phrase. The first word may be inflected and the
 * rest may come later: "turn on" matches "I turned the flashlight on".
 */
export function says(text, phrase) {
  const tokens = Array.isArray(text) ? text : tokensOf(text);
  const [first, ...rest] = tokensOf(phrase);
  return tokens.some((token, i) => {
    if (!sameWord(token, first)) return false;
    let from = i + 1;
    for (const word of rest) {
      const at = tokens.indexOf(word, from);
      if (at < 0) return false;
      from = at + 1;
    }
    return true;
  });
}

/** Objects named in the text, in the scenario's order. */
const mentioned = (scenario, tokens) =>
  scenario.objects.filter((o) => o.names.some((name) => {
    const words = tokensOf(name);
    return tokens.some((t, i) => words.every((w, k) => tokens[i + k] === w || (k === words.length - 1 && sameWord(tokens[i + k] ?? '', w))));
  }));

/**
 * Understands the player's command with fixed rules: a verb of a step and the
 * object (named in the text or the one the player clicked).
 *
 * @param {object} scenario
 * @param {RoomState} state
 * @param {{ text: string, objectId?: string|null }} input
 * @returns {Interpretation}
 */
export function interpret(scenario, state, { text, objectId = null }) {
  const tokens = tokensOf(text);
  const named = mentioned(scenario, tokens).map((o) => o.id);
  const targets = named.length ? named : objectId ? [objectId] : [];

  for (const target of targets) {
    const steps = scenario.steps.filter((s) => s.object === target);
    const step = steps.find((s) => !isDone(state, s.id) && s.verbs.some((v) => says(tokens, v)));
    if (step) return { kind: 'step', stepId: step.id, objectId: target };
  }
  if (targets.includes('zib') || scenario.talk.verbs.some((v) => says(tokens, v))) return { kind: 'talk' };
  const target = targets[0] ?? null;
  if (target && scenario.look.verbs.some((v) => says(tokens, v))) return { kind: 'look', objectId: target };
  if (target && scenario.steps.some((s) => s.object === target && isDone(state, s.id) && s.verbs.some((v) => says(tokens, v)))) {
    return { kind: 'look', objectId: target, already: true };
  }
  return named.length && onlyNames(scenario, tokens, named) ? { kind: 'unknown', objectId: target, noVerb: true } : { kind: 'unknown', objectId: target };
}

const FILLERS = new Set(['the', 'a', 'an', 'my', 'this', 'that', 'it']);

/** True when the text only names things, with no verb ("flashlight", "the red button"). */
function onlyNames(scenario, tokens, named) {
  const nameWords = new Set(
    scenario.objects.filter((o) => named.includes(o.id)).flatMap((o) => o.names.flatMap(tokensOf)),
  );
  return tokens.every((t) => FILLERS.has(t) || [...nameWords].some((w) => sameWord(t, w)));
}

/**
 * What the AI can choose from when the rules do not understand the command:
 * the steps not done yet, looking and talking to Zib.
 */
export function aiChoices(scenario, state) {
  return [
    ...scenario.steps.filter((s) => !isDone(state, s.id)).map((s) => ({ id: s.id, description: s.action })),
    { id: 'look', description: 'look at something' },
    { id: 'talk', description: 'talk to Zib or ask for help' },
  ];
}

/** Turns the AI's choice into an interpretation the rules can apply. */
export function fromChoice(scenario, choice, objectId = null) {
  const step = scenario.steps.find((s) => s.id === choice);
  if (step) return { kind: 'step', stepId: step.id, objectId: step.object };
  if (choice === 'talk') return { kind: 'talk' };
  if (choice === 'look' && objectId) return { kind: 'look', objectId };
  return { kind: 'unknown', objectId };
}

const UNKNOWN_TEXT = 'Zib does not understand. Try a short sentence with a verb, like "open the drawer".';
const ALREADY_TEXT = 'You already did that.';
const noVerbText = (name) => `What do you want to do with the ${name}? Write a verb too, like "look at the ${name}".`;

/** A hint for the next step, from Zib. */
export function hint(scenario, state) {
  const step = nextStep(scenario, state);
  return {
    state: { ...state, hints: state.hints + 1 },
    result: {
      type: 'hint',
      text: '',
      help: [],
      zib: step ? step.hint : scenario.end,
      zibHelp: roomKey(scenario, step ? `step.${step.id}.hint` : 'end'),
      stepId: step?.id,
    },
  };
}

/**
 * Applies an interpretation. Only the rules decide whether the room moves on.
 *
 * @returns {{ state: RoomState, result: RoomResult }}
 */
export function act(scenario, state, interpretation) {
  const moved = { ...state, moves: state.moves + 1 };
  const dark = isDark(scenario, state);

  if (interpretation.kind === 'talk') return hint(scenario, moved);

  const darkResult = { type: 'dark', text: scenario.dark, help: [roomKey(scenario, 'dark')] };

  if (interpretation.kind === 'look') {
    const { objectId } = interpretation;
    if (dark && !visibleObjects(scenario, state).some((o) => o.id === objectId)) {
      return { state: moved, result: darkResult };
    }
    const { text, key } = looks(scenario, state, objectId);
    return {
      state: moved,
      result: interpretation.already
        ? { type: 'already', text: `${ALREADY_TEXT} ${text}`, help: ['escape.already', key] }
        : { type: 'look', text, help: [key] },
    };
  }

  if (interpretation.kind === 'step') {
    const step = scenario.steps.find((s) => s.id === interpretation.stepId);
    const key = (part) => roomKey(scenario, `step.${step.id}.${part}`);
    if (canDo(state, step)) {
      const next = { ...moved, done: [...state.done, step.id], misses: 0 };
      const escaped = isEscaped(scenario, next);
      return {
        state: next,
        result: {
          type: 'done',
          text: escaped ? `${step.done} ${scenario.end}` : step.done,
          help: escaped ? [key('done'), roomKey(scenario, 'end')] : [key('done')],
          zib: step.zib,
          zibHelp: key('zib'),
          stepId: step.id,
        },
      };
    }
    return {
      state: { ...moved, misses: state.misses + 1 },
      result: dark
        ? darkResult
        : step.locked
          ? { type: 'locked', text: step.locked, help: [key('locked')], stepId: step.id }
          : { type: 'locked', text: UNKNOWN_TEXT, help: ['escape.unknown'], stepId: step.id },
    };
  }

  const object = interpretation.noVerb && scenario.objects.find((o) => o.id === interpretation.objectId);
  const result = object
    ? { type: 'unknown', text: noVerbText(object.name), help: [{ id: 'escape.noVerb', vars: { name: object.name } }] }
    : { type: 'unknown', text: UNKNOWN_TEXT, help: ['escape.unknown'] };
  return { state: { ...moved, misses: state.misses + 1 }, result };
}

/** After this many commands without progress, the room offers a hint. */
export const MISSES_BEFORE_HINT = 2;

/** Every help key of the room's texts (the catalogs must have them all). */
export function roomHelpKeys(scenario) {
  const keys = ['intro', 'end', 'dark'];
  for (const o of scenario.objects) {
    keys.push(`name.${o.id}`, `object.${o.id}`, ...Object.keys(o.after ?? {}).map((stepId) => `object.${o.id}.after.${stepId}`));
  }
  for (const s of scenario.steps) {
    keys.push(...['done', 'zib', 'hint', ...(s.locked ? ['locked'] : [])].map((part) => `step.${s.id}.${part}`));
  }
  return keys.map((path) => roomKey(scenario, path));
}

/** The room's words that are not in the player's collection yet (to save at the end, US-003). */
export const newWords = (scenario, savedTerms) => {
  const saved = new Set(savedTerms.map((t) => t.toLowerCase()));
  return scenario.words.filter((w) => !saved.has(w.term.toLowerCase()));
};
