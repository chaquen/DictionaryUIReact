import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import AppProviders from './context/AppProviders';
import { EventType, Idea, createEvent } from './domain/learningEvent';
import { createReviewCard } from './domain/scheduling';
import { nextNewWords } from './domain/learningPath';
import { candidates, wordOfTheDay } from './domain/dailyChallenge';
import { dayKey } from './domain/learningEvent';
import { createLocalStorageDailyChallengeRepository } from './repositories/dailyChallenge/LocalStorageDailyChallengeRepository';
import { createLocalStorageLearningEventRepository } from './repositories/learningEvents/LocalStorageLearningEventRepository';
import { createLocalStoragePreferencesRepository } from './repositories/preferences/LocalStoragePreferencesRepository';
import { createLocalStorageReviewRepository } from './repositories/review/LocalStorageReviewRepository';
import { createLocalStorageLearningPathRepository } from './repositories/learningPath/LocalStorageLearningPathRepository';
import { createNgslVocabularyRepository } from './repositories/vocabulary/NgslVocabularyRepository';
import { createMemoryStorage } from './repositories/shared/jsonStore';
import { buildWord, createFakeSavedWords, createFakeWordLookup } from './test/fakes';
import { createFakeSpeechRecognition } from './test/fakeSpeech';
import { answerByKind, createFakeLanguageModel } from './test/fakeLanguageModel';
import { createChromeAiTutorRepository } from './repositories/aiTutor/ChromeAiTutorRepository';
import { createLocalStorageCompanionRepository } from './repositories/companion/LocalStorageCompanionRepository';

const NOW = new Date('2026-11-19T10:00:00');

function fakeTranslation(available = true) {
  return {
    availability: async () => (available ? 'available' : 'unavailable'),
    translate: async (text) =>
      available ? { status: 'ok', text: `ES: ${text}` } : { status: 'error', code: 'unavailable', message: 'Translation is not available in this browser.' },
  };
}

function renderApp({
  saved = [],
  dictionary,
  route = '/',
  cards = [],
  events = [],
  path = null,
  translationAvailable = true,
  images = {},
  clock = () => NOW,
  storage = createMemoryStorage(),
  ai,
} = {}) {
  const repositories = {
    vocabulary: createNgslVocabularyRepository(),
    learningPath: createLocalStorageLearningPathRepository({ storage }),
    translation: fakeTranslation(translationAvailable),
    images: { findImages: async (term) => images[term] ?? [] },
    wordLookup: createFakeWordLookup(dictionary),
    savedWords: createFakeSavedWords(saved),
    learningEvents: createLocalStorageLearningEventRepository({ storage }),
    preferences: createLocalStoragePreferencesRepository({ storage }),
    review: createLocalStorageReviewRepository({ storage }),
    dailyChallenge: createLocalStorageDailyChallengeRepository({ storage }),
    aiTutor: createChromeAiTutorRepository({ api: ai }),
    companion: createLocalStorageCompanionRepository({ storage }),
  };
  repositories.review.saveAll(cards);
  if (path) repositories.learningPath.save(path);
  events.forEach((e) => repositories.learningEvents.append(e));
  render(
    <AppProviders repositories={repositories} clock={clock}>
      <MemoryRouter initialEntries={[route]}>
        <App />
      </MemoryRouter>
    </AppProviders>,
  );
  return repositories;
}

describe('App — search and collection', () => {
  it('shows an empty home that leads to the search when the vocabulary path is off', async () => {
    const user = userEvent.setup();
    const { preferences } = renderApp({ route: '/lab' });
    await user.click(await screen.findByRole('switch', { name: /essential vocabulary path/i }));
    expect((await preferences.get()).flags.learn).toBe(false);

    await user.click(screen.getByRole('link', { name: /home/i }));
    await user.click(await screen.findByRole('button', { name: /search your first word/i }));

    expect(screen.getByRole('searchbox', { name: /word to search/i })).toBeInTheDocument();
  });

  it('lists saved words', async () => {
    renderApp({ saved: [buildWord({ word: 'bank' })], route: '/words' });

    expect(await screen.findByText('bank')).toBeInTheDocument();
    expect(screen.getByText(/\+1 more definition\b/)).toBeInTheDocument();
  });

  it('searches a word, saves it and shows it in My words', async () => {
    const user = userEvent.setup();
    const { savedWords, review, learningEvents } = renderApp({ route: '/search' });

    await user.type(await screen.findByRole('searchbox'), 'Hello{Enter}');

    expect(await screen.findByRole('heading', { name: /hello/i })).toBeInTheDocument();
    expect(screen.getByText('A greeting said when meeting someone.')).toBeInTheDocument();
    expect(screen.getByText('hi')).toBeInTheDocument();
    expect(screen.getByText('goodbye')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /save word/i }));
    expect(await screen.findByRole('button', { name: /saved/i })).toBeInTheDocument();
    expect((await savedWords.list()).map((w) => w.word)).toEqual(['hello']);
    expect((await review.list()).map((c) => [c.term, c.strategy])).toEqual([['hello', 'fsrs6']]);
    expect((await learningEvents.list()).map((e) => e.type)).toEqual([EventType.WORD_SAVED]);

    await user.click(screen.getByRole('link', { name: /my words/i }));
    const grid = await screen.findByRole('region', { name: /my words/i });
    expect(within(grid).getByText('hello')).toBeInTheDocument();
  });

  it('tells the user when a word does not exist', async () => {
    const user = userEvent.setup();
    renderApp();

    await user.click(await screen.findByRole('link', { name: /^search$/i }));
    await user.type(screen.getByRole('searchbox'), 'qwertyzx{Enter}');

    expect(await screen.findByText('No definitions found for "qwertyzx".')).toBeInTheDocument();
  });

  it('validates empty searches without calling the dictionary', async () => {
    const user = userEvent.setup();
    renderApp({ route: '/search' });

    await user.click(within(await screen.findByRole('search')).getByRole('button', { name: /search/i }));

    expect(screen.getByText('Write a word to search.')).toBeInTheDocument();
  });

  it('tells the user when a word cannot be saved', async () => {
    const user = userEvent.setup();
    const { savedWords } = renderApp({ route: '/search' });
    savedWords.save = async () => {
      throw new Error('QuotaExceededError');
    };

    await user.type(await screen.findByRole('searchbox'), 'hello{Enter}');
    await user.click(await screen.findByRole('button', { name: /save word/i }));

    expect(await screen.findByText('Could not update your saved words.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /save word/i })).toBeInTheDocument();
  });

  it('removes a saved word and its review card', async () => {
    const user = userEvent.setup();
    const { review } = renderApp({ saved: [buildWord({ word: 'bank' })], route: '/words' });

    await user.click(await screen.findByRole('button', { name: 'Remove "bank"' }));

    expect(await screen.findByText(/haven't saved any words yet/i)).toBeInTheDocument();
    expect(await review.list()).toEqual([]);
  });
});

describe('App — spaced repetition (#1)', () => {
  it('creates review cards for words saved before and reviews them', async () => {
    const user = userEvent.setup();
    const { review, learningEvents } = renderApp({ saved: [buildWord({ word: 'bank' })], route: '/review' });

    expect(await screen.findByRole('heading', { name: /bank/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /show answer/i }));
    expect(screen.getAllByText('A greeting said when meeting someone.').length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: 'Good' }));

    expect(await screen.findByText(/all caught up/i)).toBeInTheDocument();
    expect(screen.getByText(/you reviewed 1 word and remembered 1/i)).toBeInTheDocument();
    expect(screen.getByText(/next review:/i)).toBeInTheDocument();

    const [card] = await review.list();
    expect(card.reviews).toBe(1);
    const [event] = await learningEvents.list();
    expect(event).toMatchObject({ idea: Idea.REVIEW, type: EventType.WORD_REVIEWED, term: 'bank', correct: true });
    expect(event.meta).toMatchObject({ grade: 3, strategy: 'fsrs6', predictedRecall: null });
  });

  it('lets you grade a word right away, without opening the answer', async () => {
    const user = userEvent.setup();
    const { review } = renderApp({ saved: [buildWord({ word: 'bank' })], route: '/review' });

    expect(await screen.findByRole('heading', { name: /bank/i })).toBeInTheDocument();
    expect(screen.queryByTestId('review-answer')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Easy' }));

    expect(await screen.findByText(/all caught up/i)).toBeInTheDocument();
    expect((await review.list())[0].reviews).toBe(1);
  });

  it('shows how many words are due on the home screen and in the navigation', async () => {
    renderApp({ saved: [buildWord({ word: 'bank' }), buildWord({ word: 'run' })] });

    expect(await screen.findByText(/you have/i)).toHaveTextContent('You have 2 words to review today.');
    expect(screen.getByRole('link', { name: /review/i })).toHaveTextContent('2');
  });

  it('shows the next word by itself as soon as it becomes due', async () => {
    let now = NOW;
    const soon = new Date(NOW.getTime() + 1000).toISOString();
    renderApp({
      saved: [buildWord({ word: 'bank' })],
      cards: [{ ...createReviewCard('bank', 'fsrs6', NOW), due: soon }],
      route: '/review',
      clock: () => now,
    });

    expect(await screen.findByText(/next review: in less than a minute/i)).toBeInTheDocument();
    now = new Date(NOW.getTime() + 2000);

    expect(await screen.findByRole('heading', { name: /bank/i }, { timeout: 3000 })).toBeInTheDocument();
  });

  it('says when nothing is due', async () => {
    const later = new Date(NOW.getTime() + 3 * 86_400_000).toISOString();
    renderApp({
      saved: [buildWord({ word: 'bank' })],
      cards: [{ ...createReviewCard('bank', 'leitner', NOW), due: later }],
      route: '/review',
    });

    expect(await screen.findByText(/all caught up/i)).toBeInTheDocument();
  });
});

describe('App — game mechanics (#18)', () => {
  it('shows XP, level, streak and achievements derived from events', async () => {
    const yesterday = new Date(NOW.getTime() - 86_400_000);
    renderApp({
      saved: [buildWord({ word: 'bank' })],
      events: [
        createEvent({ idea: Idea.COLLECTION, type: EventType.WORD_SAVED, term: 'bank' }, yesterday),
        createEvent({ idea: Idea.REVIEW, type: EventType.WORD_REVIEWED, term: 'bank', correct: true }, NOW),
      ],
    });

    expect(await screen.findByTestId('xp')).toHaveTextContent('20');
    expect(screen.getByTestId('streak')).toHaveTextContent('2');
    expect(screen.getByText('First word')).toHaveTextContent('(unlocked)');
    expect(screen.getByText('Word collector')).toHaveTextContent('(locked)');
  });

  it('warns when the streak was lost', async () => {
    const lastWeek = new Date(NOW.getTime() - 7 * 86_400_000);
    renderApp({ events: [createEvent({ idea: Idea.COLLECTION, type: EventType.WORD_SAVED, term: 'x' }, lastWeek)] });

    expect(await screen.findByText(/your streak ended/i)).toBeInTheDocument();
    expect(screen.getByTestId('streak')).toHaveTextContent('0');
  });
});

describe('App — Lab (FR-009, FR-010)', () => {
  it('turns ideas off and hides them', async () => {
    const user = userEvent.setup();
    const { preferences } = renderApp({ saved: [buildWord({ word: 'bank' })], route: '/lab' });

    await user.click(await screen.findByRole('switch', { name: /spaced repetition/i }));
    await user.click(screen.getByRole('switch', { name: /game mechanics/i }));

    expect((await preferences.get()).flags).toEqual({ learn: true, review: false, gamification: false, pronunciation: true, daily: true, exercises: true, companion: true, escape: true, images: true, translation: true });
    expect(screen.queryByRole('link', { name: /^review/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /home/i }));
    expect(screen.queryByTestId('xp')).not.toBeInTheDocument();
    expect(screen.queryByText(/to review today/i)).not.toBeInTheDocument();
  });

  it('switches the algorithm for new words', async () => {
    const user = userEvent.setup();
    const { preferences, review } = renderApp({ route: '/lab' });

    await user.click(await screen.findByRole('radio', { name: /leitner/i }));
    expect((await preferences.get()).schedulingStrategy).toBe('leitner');

    await user.click(screen.getByRole('link', { name: /^search$/i }));
    await user.type(screen.getByRole('searchbox'), 'hello{Enter}');
    await user.click(await screen.findByRole('button', { name: /save word/i }));
    await screen.findByRole('button', { name: /saved/i });

    expect((await review.list())[0].strategy).toBe('leitner');
  });

  it('shows usage by idea and exports the events', async () => {
    const user = userEvent.setup();
    URL.createObjectURL = vi.fn(() => 'blob:events');
    URL.revokeObjectURL = vi.fn();
    renderApp({
      route: '/lab',
      events: [
        createEvent({ idea: Idea.REVIEW, type: EventType.WORD_REVIEWED, term: 'a', correct: true, meta: { elapsedDays: 8 } }, NOW),
      ],
    });

    const usage = (await screen.findByText('Usage by idea')).closest('.card');
    expect(within(usage).getByRole('cell', { name: 'review' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /export data/i }));
    expect(await screen.findByText('Exported 1 events.')).toBeInTheDocument();
    expect(URL.createObjectURL).toHaveBeenCalled();
  });
});

const START_OF_PATH = { startRank: 101, completedAt: NOW.toISOString() };

describe('App — essential vocabulary path (#19)', () => {
  it('runs the placement test the first time and then proposes words', async () => {
    const user = userEvent.setup();
    const { learningPath, learningEvents } = renderApp({ route: '/learn' });

    expect(await screen.findByText(/which of these words do you know/i)).toBeInTheDocument();
    // Know nothing in the first band → the path starts at rank 101.
    await user.click(screen.getByRole('button', { name: 'Next' }));

    expect((await learningPath.get()).placement.startRank).toBe(101);
    expect(await screen.findByText('#101 most common')).toBeInTheDocument();
    expect(screen.getByTestId('coverage')).toHaveTextContent(/you know \d+ of every 100 words/i);
    expect(screen.getByTestId('coverage-sentence')).toHaveTextContent(/The ___ is on the ___ and it is ___/);
    expect((await learningEvents.list()).map((e) => e.type)).toEqual([EventType.PLACEMENT_COMPLETED]);
  });

  it('starts further when the user knows the first band', async () => {
    const user = userEvent.setup();
    const { learningPath } = renderApp({ route: '/learn' });

    const group = await screen.findByRole('group', { name: /words to mark as known/i });
    for (const word of within(group).getAllByRole('checkbox')) await user.click(word);
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await user.click(screen.getByRole('button', { name: 'Next' })); // knows nothing in the second band

    expect((await learningPath.get()).placement.startRank).toBe(301);
  });

  it('"Learn it" saves the word with a review card; "I know it" skips it', async () => {
    const user = userEvent.setup();
    const { savedWords, review, learningEvents, learningPath } = renderApp({ route: '/learn', path: { placement: START_OF_PATH, known: [], learnedByDay: {}, extraByDay: {} } });

    const first = await screen.findByRole('heading', { level: 2 });
    const firstTerm = first.textContent.replace(/Pronounce.*?"/, '').trim();
    await user.click(screen.getByRole('button', { name: 'Learn it' }));

    await waitForTerm(savedWords, firstTerm);
    expect((await review.list()).map((c) => c.term)).toContain(firstTerm);

    const second = (await screen.findByText(/#10[2-9] most common/)).textContent;
    await user.click(screen.getByRole('button', { name: 'I know it' }));
    expect(await screen.findByText(/#10[3-9] most common/)).not.toHaveTextContent(second);

    const events = await learningEvents.list();
    expect(events.map((e) => [e.idea, e.type])).toEqual([
      [Idea.LEARN, EventType.WORD_SAVED],
      [Idea.LEARN, EventType.WORD_MARKED_KNOWN],
    ]);
    expect(events[0].meta).toMatchObject({ source: 'learn', rank: 101 });
    expect((await learningPath.get()).known).toHaveLength(1);
  });

  it('stops at the daily goal and lets the user ask for more', async () => {
    const user = userEvent.setup();
    const today = '2026-11-19';
    const learned = Array.from({ length: 10 }, (_, i) => `w${i}`);
    renderApp({ route: '/learn', path: { placement: START_OF_PATH, known: [], learnedByDay: { [today]: learned }, extraByDay: {} } });

    expect(await screen.findByText(/done for today/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /learn 5 more/i }));
    expect(await screen.findByRole('button', { name: 'Learn it' })).toBeInTheDocument();
  });

  it('shows coverage and today\'s words on the home screen', async () => {
    renderApp({ path: { placement: START_OF_PATH, known: [], learnedByDay: {}, extraByDay: {} } });

    expect(await screen.findByTestId('coverage')).toHaveTextContent(/reading goal: \d+ \/ 95 words/i);
    expect(screen.getByText(/10 new words waiting for you today/i)).toBeInTheDocument();
  });
});

describe('App — Spanish help (FR-016)', () => {
  it('translates on request and records it', async () => {
    const user = userEvent.setup();
    const { learningEvents } = renderApp({ route: '/learn', path: { placement: START_OF_PATH, known: [], learnedByDay: {}, extraByDay: {} } });

    await user.click(await screen.findByRole('button', { name: /show in spanish/i }));

    expect(await screen.findByText(/^ES: /)).toBeInTheDocument();
    expect((await learningEvents.list()).map((e) => e.type)).toEqual([EventType.TRANSLATION_SHOWN]);
  });

  it('warns when the browser cannot translate and keeps working', async () => {
    const user = userEvent.setup();
    renderApp({ route: '/learn', translationAvailable: false, path: { placement: START_OF_PATH, known: [], learnedByDay: {}, extraByDay: {} } });

    await user.click(await screen.findByRole('button', { name: /show in spanish/i }));

    expect(await screen.findByText(/translation is not available/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Learn it' })).toBeEnabled();
  });

  it('is hidden when turned off in the Lab', async () => {
    const user = userEvent.setup();
    renderApp({ route: '/lab', path: { placement: START_OF_PATH, known: [], learnedByDay: {}, extraByDay: {} } });

    await user.click(await screen.findByRole('switch', { name: /spanish help/i }));
    await user.click(screen.getByRole('link', { name: /learn/i }));

    expect(await screen.findByRole('button', { name: 'Learn it' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /show in spanish/i })).not.toBeInTheDocument();
  });
});

describe('App — bilingual help (FR-017)', () => {
  it('shows Spanish help under the instructions by default and only English with "No help"', async () => {
    const user = userEvent.setup();
    renderApp({ route: '/learn' });

    expect(await screen.findByRole('heading', { name: 'Which of these words do you know?' })).toBeInTheDocument();
    expect(screen.getByText('¿Cuáles de estas palabras conoces?')).toHaveAttribute('lang', 'es');
    expect(screen.getByRole('button', { name: 'Next' })).toHaveTextContent('Next · Siguiente');

    await user.click(screen.getByRole('link', { name: 'Lab' }));
    await user.selectOptions(screen.getByRole('combobox', { name: 'Help language' }), 'none');
    await user.click(screen.getByRole('link', { name: 'Learn' }));

    expect(await screen.findByRole('heading', { name: 'Which of these words do you know?' })).toBeInTheDocument();
    expect(screen.queryByText('¿Cuáles de estas palabras conoces?')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toHaveTextContent(/^Next$/);
  });
});

describe('App — images (#12)', () => {
  const picture = (n) => ({
    url: `https://img.test/${n}.jpg`,
    width: 480,
    height: 320,
    title: `Picture ${n}.jpg`,
    author: `Author ${n}`,
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    pageUrl: `https://commons.wikimedia.org/wiki/File:Picture_${n}.jpg`,
  });

  it('shows a picture with its attribution on the new word and offers another one', async () => {
    const user = userEvent.setup();
    const path = { placement: START_OF_PATH, known: [], learnedByDay: {}, extraByDay: {} };
    // The first new word is the NGSL word at the start of the path.
    const list = await createNgslVocabularyRepository().list();
    const { term } = nextNewWords(list, path, [], 1)[0];

    const { learningEvents } = renderApp({ route: '/learn', path, images: { [term]: [picture(1), picture(2)] } });

    expect(await screen.findByRole('img', { name: `Picture for "${term}"` })).toHaveAttribute('src', 'https://img.test/1.jpg');
    expect(screen.getByText(/Author 1/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /another image/i }));

    expect(screen.getByRole('img', { name: `Picture for "${term}"` })).toHaveAttribute('src', 'https://img.test/2.jpg');
    expect((await learningEvents.list()).map((e) => e.type)).toEqual([EventType.IMAGE_SHOWN, EventType.IMAGE_REJECTED]);
    expect((await learningEvents.list())[1].meta.action).toBe('another');
  });

  it('shows what the pictogram means when the source explains it', async () => {
    const path = { placement: START_OF_PATH, known: [], learnedByDay: {}, extraByDay: {} };
    const list = await createNgslVocabularyRepository().list();
    const { term } = nextNewWords(list, path, [], 1)[0];
    renderApp({ route: '/learn', path, images: { [term]: [{ ...picture(1), caption: 'Remain upright on your feet.' }] } });

    expect(await screen.findByTestId('image-caption')).toHaveTextContent('Remain upright on your feet.');
  });

  it('skips a picture whose file does not load', async () => {
    const path = { placement: START_OF_PATH, known: [], learnedByDay: {}, extraByDay: {} };
    const list = await createNgslVocabularyRepository().list();
    const { term } = nextNewWords(list, path, [], 1)[0];
    renderApp({ route: '/learn', path, images: { [term]: [picture(1), picture(2)] } });

    const first = await screen.findByRole('img', { name: `Picture for "${term}"` });
    fireEvent.error(first);

    expect(screen.getByRole('img', { name: `Picture for "${term}"` })).toHaveAttribute('src', 'https://img.test/2.jpg');
  });

  it('shows no image nor example when there are none', async () => {
    renderApp({ route: '/learn', path: { placement: START_OF_PATH, known: [], learnedByDay: {}, extraByDay: {} } });
    await screen.findByRole('button', { name: 'Learn it' });
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.queryByTestId('word-example')).not.toBeInTheDocument();
  });

  it('shows a highlighted example of use', async () => {
    const path = { placement: START_OF_PATH, known: [], learnedByDay: {}, extraByDay: {} };
    const list = await createNgslVocabularyRepository().list();
    const { term } = nextNewWords(list, path, [], 1)[0];
    const example = `They ${term} it every day.`;
    const word = buildWord({
      word: term,
      meanings: [{ partOfSpeech: 'verb', definitions: [{ text: 'A meaning.', example }], synonyms: [], antonyms: [] }],
    });

    renderApp({ route: '/learn', path, dictionary: [word] });

    const box = await screen.findByTestId('word-example');
    expect(box).toHaveTextContent(example);
    expect(within(box).getByText(term, { selector: 'mark' })).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });
});

describe('App — pronunciation (#2)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.removeItem('dictionary-ui:speech-local-failed:v1');
  });

  const path = { placement: START_OF_PATH, known: [], learnedByDay: {}, extraByDay: {} };
  const firstWord = async () => nextNewWords(await createNgslVocabularyRepository().list(), path, [], 1)[0].term;

  it('says when the word was understood and records the attempt (on the device)', async () => {
    const user = userEvent.setup();
    const term = await firstWord();
    const api = createFakeSpeechRecognition({ heard: [`${term}.`, 'something else'] });
    vi.stubGlobal('SpeechRecognition', api);
    const { learningEvents } = renderApp({ route: '/learn', path });

    await user.click(await screen.findByRole('button', { name: 'Say it' }));

    expect(await screen.findByText(/well said!/i)).toBeInTheDocument();
    expect(api.instances[0].processLocally).toBe(true);
    const [event] = await learningEvents.list();
    expect(event).toMatchObject({ idea: Idea.PRONUNCIATION, type: EventType.PRONUNCIATION_ATTEMPT, term, correct: true });
    expect(event.meta).toMatchObject({ local: true, source: 'learn' });
    expect(screen.queryByText(/sent to google/i)).not.toBeInTheDocument();
  });

  it('shows what it heard when it does not match and lets you try again', async () => {
    const user = userEvent.setup();
    const term = await firstWord();
    vi.stubGlobal('SpeechRecognition', createFakeSpeechRecognition({ heard: ['banana'] }));
    const { learningEvents } = renderApp({ route: '/learn', path });

    await user.click(await screen.findByRole('button', { name: 'Say it' }));

    expect(await screen.findByText(/I heard "banana"/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeEnabled();
    expect((await learningEvents.list())[0]).toMatchObject({ term, correct: false });
  });

  it('downloads the on-device model on the first click when needed', async () => {
    const user = userEvent.setup();
    const term = await firstWord();
    const api = createFakeSpeechRecognition({ availability: 'downloadable', heard: [term] });
    vi.stubGlobal('SpeechRecognition', api);
    renderApp({ route: '/learn', path });

    await user.click(await screen.findByRole('button', { name: 'Say it' }));

    expect(await screen.findByText(/well said!/i)).toBeInTheDocument();
    expect(api.install).toHaveBeenCalledWith({ langs: ['en-US'] });
  });

  it('falls back to Google only after telling you, when the on-device model cannot be downloaded', async () => {
    const user = userEvent.setup();
    const term = await firstWord();
    const api = createFakeSpeechRecognition({ availability: 'downloadable', installOk: false, heard: [term] });
    vi.stubGlobal('SpeechRecognition', api);
    renderApp({ route: '/learn', path });

    await user.click(await screen.findByRole('button', { name: 'Say it' }));
    expect(await screen.findByText(/on-device recognition isn't available here/i)).toBeInTheDocument();
    expect(screen.getByText(/sent to Google/)).toBeInTheDocument();
    expect(api.instances).toHaveLength(0);

    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText(/well said!/i)).toBeInTheDocument();
    expect(api.instances[0].processLocally).toBeUndefined();
  });

  it('does not ask again on the next word after the on-device download failed', async () => {
    const user = userEvent.setup();
    const term = await firstWord();
    localStorage.setItem('dictionary-ui:speech-local-failed:v1', String(Date.now()));
    const api = createFakeSpeechRecognition({ availability: 'downloadable', heard: [term] });
    vi.stubGlobal('SpeechRecognition', api);
    renderApp({ route: '/learn', path });

    expect(await screen.findByText(/sent to Google/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Say it' }));

    expect(await screen.findByText(/well said!/i)).toBeInTheDocument();
    expect(api.install).not.toHaveBeenCalled();
  });

  it('warns when the voice goes to Google and explains microphone errors', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('SpeechRecognition', createFakeSpeechRecognition({ availability: 'unavailable', error: 'not-allowed' }));
    renderApp({ route: '/learn', path });

    expect(await screen.findByText(/sent to Google/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Say it' }));
    expect(await screen.findByText(/allow the microphone/i)).toBeInTheDocument();
  });

  it('in review, unlocks grading only after saying the word', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('SpeechRecognition', createFakeSpeechRecognition({ heard: ['bank'] }));
    const { review } = renderApp({ saved: [buildWord({ word: 'bank' })], route: '/review' });

    await screen.findByRole('button', { name: 'Say it' });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Good' })).toBeDisabled());
    expect(screen.getByText(/say the word first/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Say it' }));
    await user.click(await screen.findByRole('button', { name: 'Good', disabled: false }));

    expect(await screen.findByText(/all caught up/i)).toBeInTheDocument();
    expect((await review.list())[0].reviews).toBe(1);
  });

  it('in review, unlocks grading when the microphone is blocked', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('SpeechRecognition', createFakeSpeechRecognition({ error: 'not-allowed' }));
    renderApp({ saved: [buildWord({ word: 'bank' })], route: '/review' });

    await user.click(await screen.findByRole('button', { name: 'Say it' }));

    expect(await screen.findByRole('button', { name: 'Easy', disabled: false })).toBeEnabled();
  });

  it('helps with the pronunciation: Spanish-style spelling and how to make hard sounds', async () => {
    const user = userEvent.setup();
    const term = await firstWord();
    renderApp({ route: '/learn', path, dictionary: [buildWord({ word: term, phonetic: '/hoʊl/' })] });

    const help = await screen.findByTestId('phonetic-help');
    expect(help).toHaveTextContent('Sounds like: joul');
    await user.click(within(help).getByRole('button', { name: 'How to say /h/' }));
    expect(within(help).getByRole('note')).toHaveTextContent(/soft breath/);
    expect(within(help).getByRole('button', { name: /slowly/ })).toBeInTheDocument();
  });

  it('shows which sound changed when the word is not understood', async () => {
    const user = userEvent.setup();
    const term = await firstWord();
    vi.stubGlobal('SpeechRecognition', createFakeSpeechRecognition({ heard: ['home'] }));
    renderApp({
      route: '/learn',
      path,
      dictionary: [buildWord({ word: term, phonetic: '/hoʊl/' }), buildWord({ word: 'home', phonetic: '/hoʊm/' })],
    });

    await user.click(await screen.findByRole('button', { name: 'Say it' }));

    const diff = await screen.findByTestId('pronunciation-diff');
    expect(diff).toHaveTextContent('home /hoʊm/');
    expect(diff).toHaveTextContent('Say /l/ instead of /m/ at the end.');
  });

  it('is hidden without speech recognition', async () => {
    renderApp({ route: '/learn', path });
    await screen.findByRole('button', { name: 'Learn it' });
    expect(screen.queryByRole('button', { name: 'Say it' })).not.toBeInTheDocument();
  });
});

describe('App — daily word (#3)', () => {
  afterEach(() => vi.unstubAllGlobals());

  const path = { placement: { startRank: 301, completedAt: NOW.toISOString() }, known: [], learnedByDay: {}, extraByDay: {} };
  const secretWord = async () => wordOfTheDay(dayKey(NOW), candidates(await createNgslVocabularyRepository().list(), { startRank: 301 }));
  const guess = async (user, text) => {
    await user.type(screen.getByRole('textbox', { name: /your guess/i }), text);
    await user.click(screen.getByRole('button', { name: /^guess/i }));
  };
  const loseTheGame = async (user) => {
    for (const word of ['aaaa', 'bbbb', 'cccc', 'dddd']) {
      await screen.findByRole('textbox', { name: /your guess/i });
      await guess(user, word);
    }
    await screen.findByText(/not this time/i);
  };

  it('gives a hint after each miss, solves the word, lets you learn it and share it', async () => {
    const user = userEvent.setup();
    const { term } = await secretWord();
    const dictionary = [
      buildWord({
        word: term,
        meanings: [{ partOfSpeech: 'noun', definitions: [{ text: 'x', example: `I like the ${term} a lot.` }], synonyms: [], antonyms: [] }],
      }),
    ];
    const images = { [term]: [{ url: 'https://img/1.png', source: 'arasaac', author: 'A', license: 'L', title: 't', pageUrl: 'p' }] };
    const repositories = renderApp({ route: '/daily', path, dictionary, images });

    expect(await screen.findByLabelText(`${term.length} letters`)).toHaveTextContent('_ '.repeat(term.length).trim());
    expect(screen.getByTestId('daily-definition')).not.toHaveTextContent(new RegExp(`\\b${term}`, 'i'));
    expect(screen.queryByRole('button', { name: /listen to the word/i })).not.toBeInTheDocument();

    await guess(user, 'zzzz');
    expect(await screen.findByRole('button', { name: /listen to the word/i })).toBeInTheDocument();
    await guess(user, 'qqqq');
    expect(await screen.findByLabelText(new RegExp(`starts with ${term[0]}`))).toHaveTextContent(new RegExp(`^${term[0]} _`));
    await guess(user, 'wwww');
    const picture = await screen.findByTestId('picture-hint');
    expect(await within(picture).findByRole('img', { name: 'Picture hint' })).toBeInTheDocument();
    expect(within(picture).getByText(/I like the _____ a lot\./)).toBeInTheDocument();
    expect(screen.getByText(/1 try left/i)).toBeInTheDocument();

    await guess(user, term.toUpperCase());

    expect(await screen.findByText(/you got it in 4 of 4 tries/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: new RegExp(term, 'i') })).toBeInTheDocument();
    expect(screen.getByTestId('share-text')).toHaveTextContent('Daily word · Nov 19 · 4/4 🟥🟥🟥🟩');
    expect(screen.getByTestId('share-text')).not.toHaveTextContent(new RegExp(`\\b${term}\\b`));
    expect(screen.queryByRole('textbox', { name: /your guess/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /learn it/i }));
    expect(await screen.findByText(/in your words/i)).toBeInTheDocument();
    expect((await repositories.savedWords.list()).map((w) => w.word)).toEqual([term]);
    const events = await repositories.learningEvents.list();
    expect(events.find((e) => e.type === EventType.DAILY_COMPLETED)).toMatchObject({
      idea: Idea.DAILY,
      term,
      correct: true,
      meta: { attempts: 4, hints: 3, byVoice: 0 },
    });

    await user.click(screen.getByRole('button', { name: /share result/i }));
    expect(await screen.findByText('Copied!')).toBeInTheDocument();
    expect(await navigator.clipboard.readText()).toMatch(/^Daily word · Nov 19 · 4\/4/);
    expect((await repositories.learningEvents.list()).some((e) => e.type === EventType.DAILY_SHARED)).toBe(true);
  });

  it('keeps the same word and result when you come back the same day', async () => {
    const user = userEvent.setup();
    const { term } = await secretWord();
    const storage = createMemoryStorage();
    renderApp({ route: '/daily', path, storage });
    await loseTheGame(user);
    expect(screen.getByRole('heading', { name: new RegExp(term, 'i') })).toBeInTheDocument();
    cleanup();

    renderApp({ route: '/daily', storage });
    expect(await screen.findByText(/not this time/i)).toBeInTheDocument();
    expect(screen.getByTestId('share-text')).toHaveTextContent('X/4 🟥🟥🟥🟥');
    expect(screen.queryByRole('textbox', { name: /your guess/i })).not.toBeInTheDocument();
  });

  it('fills the guess with what it heard', async () => {
    const user = userEvent.setup();
    const { term } = await secretWord();
    vi.stubGlobal('SpeechRecognition', createFakeSpeechRecognition({ heard: [`${term}.`] }));
    const { learningEvents } = renderApp({ route: '/daily', path });

    await user.click(await screen.findByRole('button', { name: /say your guess/i }));
    await waitFor(() => expect(screen.getByRole('textbox', { name: /your guess/i })).toHaveValue(term));
    await user.click(screen.getByRole('button', { name: /^guess/i }));

    expect(await screen.findByText(/you got it in 1 of 4 tries/i)).toBeInTheDocument();
    expect((await learningEvents.list()).find((e) => e.type === EventType.DAILY_COMPLETED).meta.byVoice).toBe(1);
  });

  it('hides the daily word when the idea is off', async () => {
    const user = userEvent.setup();
    renderApp({ route: '/lab', path });
    await user.click(await screen.findByRole('switch', { name: /daily word/i }));
    expect(screen.queryByRole('link', { name: /daily word/i })).not.toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: /^home/i }));
    expect(screen.queryByRole('button', { name: /^play/i })).not.toBeInTheDocument();
  });

  it('invites to play from home and links to the result once played', async () => {
    const user = userEvent.setup();
    renderApp({ path });
    await user.click(await screen.findByRole('button', { name: /^play/i }));
    await loseTheGame(user);
    await user.click(screen.getByRole('link', { name: /^home/i }));
    expect(await screen.findByText(/you played today’s word/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /see result/i })).toBeInTheDocument();
  });
});

describe('App — practice with the on-device AI (#7, #9)', () => {
  const saved = ['apple', 'river', 'stone'].map((word) =>
    buildWord({
      word,
      meanings: [{ partOfSpeech: 'noun', definitions: [{ text: `meaning of ${word}`, example: null }], synonyms: [], antonyms: [] }],
    }),
  );
  // "river" is the word the user fails most, so it comes first (P16).
  const cards = [{ ...createReviewCard('river', 'fsrs6', NOW), lapses: 2, reviews: 3, due: new Date('2026-12-30') }];
  const answers = {
    fillIn: { sentence: 'The river is very long.' },
    sentence: { verdict: 'almost', corrected: 'I swim in the river.', explanation: 'Use "the" before "river".' },
    story: { title: 'A walk', story: 'Ana walks by the river and eats an apple. The river is cold.' },
    explanation: { score: 'good', reply: 'Ooh, water that moves! Zib likes it.', tip: 'Say where rivers go.' },
  };
  const renderPractice = (options = {}) =>
    renderApp({ route: '/practice', saved, cards, ai: createFakeLanguageModel({ answer: answerByKind(answers) }), ...options });

  it('explains that the AI is missing and keeps the rest of the app working', async () => {
    renderApp({ route: '/practice', saved });
    expect(await screen.findByText(/not available in this browser/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^search/i })).toBeInTheDocument();
  });

  it('needs at least 3 words', async () => {
    renderPractice({ saved: saved.slice(0, 2) });
    expect(await screen.findByText(/save at least 3 words/i)).toBeInTheDocument();
  });

  it('downloads the model from a click and then shows the exercises', async () => {
    const user = userEvent.setup();
    const ai = createFakeLanguageModel({ availability: 'downloadable', answer: answerByKind(answers) });
    renderPractice({ ai });
    await user.click(await screen.findByRole('button', { name: /download the ai model/i }));
    expect(await screen.findByTestId('fill-in')).toBeInTheDocument();
    expect(ai.create).toHaveBeenCalled();
  });

  it('fills in the blank with the word you fail most', async () => {
    const user = userEvent.setup();
    const { learningEvents } = renderPractice();

    expect(await screen.findByTestId('fill-in-sentence')).toHaveTextContent('The _____ is very long.');
    await user.click(within(screen.getByRole('group', { name: 'Options' })).getByRole('button', { name: 'river' }));

    expect(await screen.findByText('Right!')).toBeInTheDocument();
    expect((await learningEvents.list()).find((e) => e.type === EventType.EXERCISE_DONE)).toMatchObject({
      idea: Idea.EXERCISES,
      term: 'river',
      correct: true,
      meta: { kind: 'fill_in' },
    });
  });

  it('corrects your own sentence and asks you to use the word first', async () => {
    const user = userEvent.setup();
    const { learningEvents } = renderPractice();
    await user.click(await screen.findByRole('button', { name: /write a sentence/i }));

    const box = screen.getByRole('textbox', { name: /your sentence/i });
    await user.type(box, 'I swim in the lake.');
    await user.click(screen.getByRole('button', { name: /^check/i }));
    expect(screen.getByText(/use the word "river" in your sentence/i)).toBeInTheDocument();

    await user.clear(box);
    await user.type(box, 'I swim in river.');
    await user.click(screen.getByRole('button', { name: /^check/i }));

    const feedback = await screen.findByTestId('sentence-feedback');
    expect(within(feedback).getByText('Almost')).toBeInTheDocument();
    expect(within(feedback).getByText('I swim in the river.')).toBeInTheDocument();
    expect(within(feedback).getByText('Use "the" before "river".')).toBeInTheDocument();
    const event = (await learningEvents.list()).find((e) => e.type === EventType.EXERCISE_DONE);
    expect(event).toMatchObject({ term: 'river', correct: true, meta: { kind: 'sentence', verdict: 'almost' } });
  });

  it('writes a mini story with your words to fill in', async () => {
    const user = userEvent.setup();
    const { learningEvents } = renderPractice();
    await user.click(await screen.findByRole('button', { name: /mini story/i }));

    expect(await screen.findByText('A walk')).toBeInTheDocument();
    await user.selectOptions(screen.getByRole('combobox', { name: 'Blank 1' }), 'river');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Blank 2' }), 'apple');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Blank 3' }), 'apple');
    await user.click(screen.getByRole('button', { name: /^check/i }));

    expect(await screen.findByText('2 of 3 right.')).toBeInTheDocument();
    expect((await learningEvents.list()).find((e) => e.type === EventType.EXERCISE_DONE)).toMatchObject({
      term: null,
      correct: false,
      meta: { kind: 'story', right: 2, total: 3 },
    });
  });

  it('lets Zib rate your explanation and ask the word again a week later', async () => {
    const user = userEvent.setup();
    const storage = createMemoryStorage();
    const { learningEvents, companion } = renderPractice({ storage });
    await user.click(await screen.findByRole('button', { name: /explain to zib/i }));

    expect(await screen.findByText(/what does "/i)).toHaveTextContent('What does "river" mean?');
    await user.type(screen.getByRole('textbox', { name: /your explanation/i }), 'Water that moves across the land.');
    await user.click(screen.getByRole('button', { name: 'Explain' }));

    const feedback = await screen.findByTestId('companion-feedback');
    expect(within(feedback).getByText('Ooh, water that moves! Zib likes it.')).toBeInTheDocument();
    expect(within(feedback).getByText('Good explanation')).toBeInTheDocument();
    expect(within(feedback).getByText('Say where rivers go.')).toBeInTheDocument();
    expect(within(feedback).getByText(/ask you about this word again in 7 days/i)).toBeInTheDocument();
    expect((await companion.get()).river).toMatchObject({ score: 'good', dueAt: new Date('2026-11-26T10:00:00').toISOString() });
    expect((await learningEvents.list()).find((e) => e.type === EventType.EXPLANATION_RATED)).toMatchObject({
      idea: Idea.COMPANION,
      term: 'river',
      correct: true,
      meta: { score: 'good', again: false },
    });

    await user.click(within(feedback).getByRole('button', { name: /next word/i }));
    expect(await screen.findByText(/what does "/i)).not.toHaveTextContent('river');
    cleanup();

    renderPractice({ storage, clock: () => new Date('2026-11-27T10:00:00') });
    await user.click(await screen.findByRole('button', { name: /explain to zib/i }));
    expect(await screen.findByText(/you told me about/i)).toHaveTextContent('"river"');
  });

  it('hides practice when both ideas are off', async () => {
    const user = userEvent.setup();
    renderPractice({ route: '/lab' });
    await user.click(await screen.findByRole('switch', { name: /ai exercises/i }));
    expect(screen.getByRole('link', { name: /^practice/i })).toBeInTheDocument();
    await user.click(screen.getByRole('switch', { name: /companion/i }));
    expect(screen.queryByRole('link', { name: /^practice/i })).not.toBeInTheDocument();
  });
});

async function waitForTerm(savedWords, term) {
  for (let i = 0; i < 50; i += 1) {
    if ((await savedWords.list()).some((w) => w.word === term)) return;
    await new Promise((r) => setTimeout(r, 20));
  }
  throw new Error(`"${term}" was not saved`);
}

describe('App — escape room (#16)', () => {
  async function say(user, text) {
    await user.type(screen.getByRole('textbox', { name: 'What do you do?' }), text);
    await user.click(screen.getByRole('button', { name: /^do it/i }));
  }

  it('is solved by writing in English without the AI, and offers to save the new words', async () => {
    const user = userEvent.setup();
    const { learningEvents, savedWords } = renderApp({ route: '/escape', saved: [buildWord({ word: 'key' })] });

    await user.click(await screen.findByRole('button', { name: /^start/i }));
    const things = screen.getByRole('group', { name: 'Things in the ship' });
    expect(within(things).getAllByRole('button').map((b) => b.textContent)).toEqual(['flashlight · linterna', 'Zib']);
    expect(screen.getByText(/está oscuro, el motor no funciona/i)).toBeInTheDocument();

    await say(user, 'open the drawer');
    expect(screen.getByText('It is too dark. You cannot see anything.')).toBeInTheDocument();

    await say(user, 'turn on the flashlight');
    expect(within(things).getByRole('button', { name: 'drawer' })).toBeInTheDocument();
    expect(screen.getByText('Thank you, Earth friend! I do not like the dark.')).toBeInTheDocument();
    expect(screen.getByText('¡Gracias, amigo de la Tierra! No me gusta la oscuridad.')).toBeInTheDocument();
    expect(screen.getByText('Ship repaired: 1 of 6')).toBeInTheDocument();

    await user.click(within(things).getByRole('button', { name: 'drawer' }));
    expect(screen.getByText('Cajón: Hay un cajón debajo del panel de control. Está cerrado.')).toBeInTheDocument();
    await say(user, 'pull it');
    for (const command of ['unlock the box', 'put the battery in the engine', 'read the map', 'push the red button']) {
      await say(user, command);
    }

    expect(await screen.findByText('You escaped in 7 moves with 0 hints!')).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'What do you do?' })).not.toBeInTheDocument();
    const types = (await learningEvents.list()).map((e) => e.type);
    expect(types).toEqual([EventType.ESCAPE_STARTED, EventType.ESCAPE_COMPLETED]);
    expect((await learningEvents.list())[1]).toMatchObject({ idea: Idea.ESCAPE, correct: true, meta: { moves: 7, hints: 0 } });

    // "key" is already saved; the others can be learned.
    expect(screen.queryByRole('button', { name: 'Learn key' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Learn drawer' }));
    await waitForTerm(savedWords, 'drawer');
    expect((await learningEvents.list()).at(-1)).toMatchObject({ type: EventType.WORD_SAVED, idea: Idea.ESCAPE, term: 'drawer' });
  });

  it('gives hints from Zib and suggests one when you are stuck', async () => {
    const user = userEvent.setup();
    renderApp({ route: '/escape' });
    await user.click(await screen.findByRole('button', { name: /^start/i }));

    await say(user, 'banana');
    await say(user, 'dance');
    expect(screen.getByText(/stuck\? zib can help/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /ask zib for a hint/i }));
    expect(screen.getByText('It is very dark. Maybe you can turn on the flashlight?')).toBeInTheDocument();
  });

  it('with the on-device AI, understands other ways of saying it and Zib uses your words', async () => {
    const user = userEvent.setup();
    const ai = createFakeLanguageModel({
      answer: answerByKind({
        command: { choice: 'light' },
        escapeLine: { line: 'Light! Now the ship is like a river of stars.' },
      }),
    });
    renderApp({ route: '/escape', saved: [buildWord({ word: 'river' })], ai });
    await user.click(await screen.findByRole('button', { name: /^start/i }));
    expect(await screen.findByText(/helps zib understand you/i)).toBeInTheDocument();

    await say(user, 'I need to see something');

    expect(await screen.findByText(/understood by the ai/i)).toBeInTheDocument();
    expect(screen.getByText('Thank you, Earth friend! I do not like the dark.')).toBeInTheDocument();
    expect(await screen.findByText(/now the ship is like a/i)).toBeInTheDocument();
    expect(screen.getByText('river', { selector: 'mark' })).toBeInTheDocument();
    expect(ai.prompts[0].prompt).toContain('I need to see something');
    expect(ai.prompts[1].prompt).toContain('"river"');
  });

  it('can be switched off in the Lab', async () => {
    const user = userEvent.setup();
    renderApp({ route: '/lab' });
    expect(await screen.findByRole('link', { name: /escape room/i })).toBeInTheDocument();
    await user.click(screen.getByRole('switch', { name: /escape room/i }));
    expect(screen.queryByRole('link', { name: /escape room/i })).not.toBeInTheDocument();
  });
});
