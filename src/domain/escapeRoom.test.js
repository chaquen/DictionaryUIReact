import { describe, expect, it } from 'vitest';
import scenario from '../data/escapeRoom/zibShip.json';
import {
  act,
  aiChoices,
  describe as describeObject,
  fromChoice,
  hint,
  interpret,
  isDark,
  isEscaped,
  newWords,
  nextStep,
  roomHelpKeys,
  says,
  startRoom,
  visibleObjects,
} from './escapeRoom';

/** Plays a list of commands with the rules only (no AI). */
function play(commands, state = startRoom()) {
  const results = [];
  for (const command of commands) {
    const input = typeof command === 'string' ? { text: command } : command;
    const turn = act(scenario, state, interpret(scenario, state, input));
    state = turn.state;
    results.push(turn.result);
  }
  return { state, results };
}

describe('escape room (#16, US-003)', () => {
  it('is a short room with 5 to 8 words and a valid chain of steps', () => {
    expect(scenario.words.length).toBeGreaterThanOrEqual(5);
    expect(scenario.words.length).toBeLessThanOrEqual(8);
    const ids = scenario.steps.map((s) => s.id);
    for (const step of scenario.steps) {
      expect(scenario.objects.some((o) => o.id === step.object)).toBe(true);
      step.requires.forEach((id) => expect(ids.indexOf(id)).toBeLessThan(ids.indexOf(step.id)));
    }
  });

  it('is solved from start to end with the rules alone', () => {
    const { state, results } = play([
      'turn on the flashlight',
      'open the drawer',
      'unlock the box with the key',
      'put the battery in the engine',
      'read the map',
      'push the red button',
    ]);
    expect(results.map((r) => r.type)).toEqual(['done', 'done', 'done', 'done', 'done', 'done']);
    expect(isEscaped(scenario, state)).toBe(true);
    expect(results.at(-1).text).toContain(scenario.end);
    expect(state).toMatchObject({ moves: 6, hints: 0, misses: 0 });
  });

  it('understands other forms: inflected verbs, words in between and the clicked object', () => {
    const { state } = play([
      'I switched the light on',
      { text: 'pull it', objectId: 'drawer' },
      'use the key on the box',
      { text: 'insert the battery', objectId: 'engine' },
      'Look at the screen',
      { text: 'press it!', objectId: 'button' },
    ]);
    expect(isEscaped(scenario, state)).toBe(true);
  });

  it('keeps the room dark until the light is on', () => {
    const state = startRoom();
    expect(isDark(scenario, state)).toBe(true);
    expect(visibleObjects(scenario, state).map((o) => o.id)).toEqual(['flashlight', 'zib']);
    const { results } = play(['open the drawer', 'look at the box']);
    expect(results.map((r) => r.type)).toEqual(['dark', 'dark']);
  });

  it('explains what is missing when a step comes too early', () => {
    const { results, state } = play(['turn on the flashlight', 'open the box', 'push the button']);
    expect(results[1]).toMatchObject({ type: 'locked', text: 'The box is locked. You need a key.' });
    expect(results[2].type).toBe('locked');
    expect(state.misses).toBe(2);
  });

  it('describes objects, and they change after their step', () => {
    const { state, results } = play(['turn on the flashlight', 'look at the drawer', 'open the drawer', 'open the drawer']);
    expect(results[1]).toEqual({
      type: 'look',
      text: scenario.objects.find((o) => o.id === 'drawer').description,
      help: ['room.zib-ship.object.drawer'],
    });
    expect(results[3].help).toEqual(['escape.already', 'room.zib-ship.object.drawer.after.drawer']);
    expect(results[3].type).toBe('already');
    expect(describeObject(scenario, state, 'drawer')).toBe('The drawer is open and empty.');
  });

  it('does not understand commands without a known verb and object', () => {
    const { results, state } = play(['banana', { text: 'dance', objectId: 'engine' }]);
    expect(results.map((r) => r.type)).toEqual(['unknown', 'unknown']);
    expect(state.misses).toBe(2);
  });

  it('asks for a verb when only a thing is written', () => {
    const state = startRoom();
    expect(interpret(scenario, state, { text: 'the flashlight' })).toMatchObject({ kind: 'unknown', noVerb: true });
    expect(interpret(scenario, state, { text: 'banana' }).noVerb).toBeUndefined();
    const { result } = act(scenario, state, interpret(scenario, state, { text: 'Flashlight' }));
    expect(result).toMatchObject({ type: 'unknown', help: [{ id: 'escape.noVerb', vars: { name: 'flashlight' } }] });
    expect(result.text).toContain('Write a verb too');
  });

  it('gives the help keys of every text it shows (FR-017)', () => {
    const { results } = play(['turn on the flashlight', 'open the box', 'open the drawer']);
    expect(results[0]).toMatchObject({ help: ['room.zib-ship.step.light.done'], zibHelp: 'room.zib-ship.step.light.zib' });
    expect(results[1].help).toEqual(['room.zib-ship.step.unlock.locked']);
    expect(hint(scenario, startRoom()).result.zibHelp).toBe('room.zib-ship.step.light.hint');
    const keys = roomHelpKeys(scenario);
    for (const result of results) [...result.help, result.zibHelp].filter(Boolean).forEach((k) => expect(keys).toContain(k));
  });

  it('gives a hint for the next step, also when talking to Zib', () => {
    const first = hint(scenario, startRoom());
    expect(first.result.zib).toBe(scenario.steps[0].hint);
    expect(first.state.hints).toBe(1);
    const { results, state } = play(['turn on the flashlight', 'hello Zib']);
    expect(results[1]).toMatchObject({ type: 'hint', stepId: 'drawer' });
    expect(state.hints).toBe(1);
    expect(nextStep(scenario, state).id).toBe('drawer');
  });

  it('turns an AI choice into a move the rules still check', () => {
    const state = startRoom();
    const choices = aiChoices(scenario, state).map((c) => c.id);
    expect(choices).toEqual([...scenario.steps.map((s) => s.id), 'look', 'talk']);
    expect(act(scenario, state, fromChoice(scenario, 'push')).result.type).toBe('dark');
    expect(act(scenario, state, fromChoice(scenario, 'light')).result.type).toBe('done');
    expect(fromChoice(scenario, 'none', 'box')).toEqual({ kind: 'unknown', objectId: 'box' });
  });

  it('matches phrasal verbs with words in between', () => {
    expect(says('turn the flashlight on', 'turn on')).toBe(true);
    expect(says('pushed it', 'push')).toBe(true);
    expect(says('the user', 'use')).toBe(false);
  });

  it('offers to save only the words that are not in the collection', () => {
    expect(newWords(scenario, ['Key', 'map']).map((w) => w.term)).not.toEqual(expect.arrayContaining(['key', 'map']));
    expect(newWords(scenario, []).length).toBe(scenario.words.length);
  });
});
