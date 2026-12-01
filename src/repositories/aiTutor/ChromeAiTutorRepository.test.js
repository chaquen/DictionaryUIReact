import { describe, expect, it } from 'vitest';
import { answerByKind, createFakeLanguageModel } from '../../test/fakeLanguageModel';
import { assertImplements } from '../contracts';
import { SCHEMAS, createChromeAiTutorRepository, createUnavailableAiTutorRepository } from './ChromeAiTutorRepository';

const word = { term: 'stand', definition: 'to be on your feet' };

describe('ChromeAiTutorRepository (#7, #9)', () => {
  it('fulfills the contract, also without on-device AI', () => {
    expect(() => assertImplements('AiTutorRepository', createChromeAiTutorRepository({ api: createFakeLanguageModel() }))).not.toThrow();
    expect(() => assertImplements('AiTutorRepository', createUnavailableAiTutorRepository())).not.toThrow();
  });

  it('is unavailable without the Prompt API', async () => {
    const tutor = createChromeAiTutorRepository({ api: undefined });
    expect(await tutor.availability()).toBe('unavailable');
    expect(await tutor.fillInSentence(word)).toEqual({ status: 'error', code: 'unavailable' });
    expect(await createUnavailableAiTutorRepository().checkSentence(word)).toEqual({ status: 'error', code: 'unavailable' });
  });

  it('downloads the model and reports progress', async () => {
    const api = createFakeLanguageModel({ availability: 'downloadable' });
    const progress = [];
    expect(await createChromeAiTutorRepository({ api }).prepare({ onProgress: (p) => progress.push(p) })).toEqual({ status: 'ok' });
    expect(progress).toEqual([1]);
    expect(api.create.mock.calls[0][0].initialPrompts[0].role).toBe('system');
  });

  it('writes a sentence with the word, constrained by a JSON Schema', async () => {
    const api = createFakeLanguageModel({ answer: answerByKind({ fillIn: { sentence: ' Please stand up for the anthem. ' } }) });
    const tutor = createChromeAiTutorRepository({ api });

    expect(await tutor.fillInSentence(word)).toEqual({ status: 'ok', sentence: 'Please stand up for the anthem.' });
    expect(api.prompts[0].options.responseConstraint).toEqual(SCHEMAS.fillIn);
    expect(api.session.destroy).toHaveBeenCalled();
  });

  it('asks again once when the sentence does not use the word, then gives up', async () => {
    let calls = 0;
    const answers = [{ sentence: 'Please sit down.' }, { sentence: 'She stands still.' }];
    const api = createFakeLanguageModel({ answer: () => JSON.stringify(answers[calls++] ?? answers[0]) });
    expect(await createChromeAiTutorRepository({ api }).fillInSentence(word)).toEqual({ status: 'ok', sentence: 'She stands still.' });

    const never = createFakeLanguageModel({ answer: answerByKind({ fillIn: { sentence: 'Nothing here.' } }) });
    expect(await createChromeAiTutorRepository({ api: never }).fillInSentence(word)).toEqual({ status: 'error', code: 'invalid' });
    expect(never.prompts).toHaveLength(2);
  });

  it('checks a sentence and rejects answers outside the schema', async () => {
    const ok = { verdict: 'almost', corrected: 'I stand here.', explanation: 'Use "stand", not "stands", with "I".' };
    const tutor = createChromeAiTutorRepository({ api: createFakeLanguageModel({ answer: answerByKind({ sentence: ok }) }) });
    expect(await tutor.checkSentence({ ...word, sentence: 'I stands here' })).toEqual({ status: 'ok', ...ok });

    const bad = createChromeAiTutorRepository({ api: createFakeLanguageModel({ answer: answerByKind({ sentence: { verdict: 'maybe' } }) }) });
    expect(await bad.checkSentence({ ...word, sentence: 'x' })).toEqual({ status: 'error', code: 'invalid' });

    const broken = createChromeAiTutorRepository({ api: createFakeLanguageModel({ answer: () => 'not json' }) });
    expect(await broken.checkSentence({ ...word, sentence: 'x' })).toEqual({ status: 'error', code: 'invalid' });
  });

  it('writes a story and returns the words it really used', async () => {
    const story = { title: 'The garden', story: 'Tom likes to stand in the garden in the morning.' };
    const tutor = createChromeAiTutorRepository({ api: createFakeLanguageModel({ answer: answerByKind({ story }) }) });
    expect(await tutor.writeStory({ terms: ['stand', 'garden', 'ladder'] })).toEqual({
      status: 'ok',
      title: 'The garden',
      story: story.story,
      terms: ['stand', 'garden'],
    });
  });

  it('rates an explanation as the alien companion', async () => {
    const answer = { score: 'good', reply: 'Zib understands a little!', tip: 'Say when people do it.' };
    const api = createFakeLanguageModel({ answer: answerByKind({ explanation: answer }) });
    const tutor = createChromeAiTutorRepository({ api });
    expect(await tutor.checkExplanation({ ...word, explanation: 'Be up on your legs.' })).toEqual({ status: 'ok', ...answer });
    expect(api.prompts[0].prompt).toMatch(/Be up on your legs/);
  });

  it('reports failures and slow answers without throwing', async () => {
    const failing = createChromeAiTutorRepository({
      api: createFakeLanguageModel({
        answer: () => {
          throw new Error('model crashed');
        },
      }),
    });
    expect(await failing.checkSentence({ ...word, sentence: 'x' })).toEqual({ status: 'error', code: 'failed' });

    const slow = createChromeAiTutorRepository({
      api: createFakeLanguageModel({ answer: () => new Promise(() => {}) }),
      timeoutMs: 10,
    });
    expect(await slow.checkSentence({ ...word, sentence: 'x' })).toEqual({ status: 'error', code: 'timeout' });
  });
});

describe('ChromeAiTutorRepository — escape room (#16)', () => {
  const choices = [
    { id: 'drawer', description: 'open the drawer' },
    { id: 'talk', description: 'talk to Zib or ask for help' },
  ];

  it('chooses one of the current actions, constrained to their ids', async () => {
    const api = createFakeLanguageModel({ answer: answerByKind({ command: { choice: 'drawer' } }) });
    const tutor = createChromeAiTutorRepository({ api });

    expect(await tutor.interpretCommand({ command: 'I want to see what is inside', object: 'drawer', choices })).toEqual({
      status: 'ok',
      choice: 'drawer',
    });
    expect(api.prompts[0].prompt).toContain('looking at the drawer');
    expect(api.prompts[0].options.responseConstraint.properties.choice.enum).toEqual(['drawer', 'talk', 'none']);
  });

  it('rejects a choice that is not available', async () => {
    const api = createFakeLanguageModel({ answer: answerByKind({ command: { choice: 'fly' } }) });
    expect(await createChromeAiTutorRepository({ api }).interpretCommand({ command: 'fly', choices })).toEqual({
      status: 'error',
      code: 'invalid',
    });
  });

  it("writes Zib's line, offering the learner's words", async () => {
    const api = createFakeLanguageModel({ answer: answerByKind({ escapeLine: { line: ' What a bright river of light! ' } }) });
    const result = await createChromeAiTutorRepository({ api }).escapeLine({ situation: 'The light is on.', words: ['river'] });

    expect(result).toEqual({ status: 'ok', line: 'What a bright river of light!' });
    expect(api.prompts[0].prompt).toContain('"river"');
    expect(await createUnavailableAiTutorRepository().escapeLine({ situation: 'x' })).toEqual({ status: 'error', code: 'unavailable' });
  });
});
