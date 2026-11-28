import { useEffect, useRef, useState } from 'react';
import Alert from 'react-bootstrap/Alert';
import Button from 'react-bootstrap/Button';
import Card from 'react-bootstrap/Card';
import Form from 'react-bootstrap/Form';
import Spinner from 'react-bootstrap/Spinner';
import { CheckCircleFill, MicFill, Share, XCircleFill } from 'react-bootstrap-icons';
import {
  MAX_ATTEMPTS,
  attemptsLeft,
  candidates,
  hintsShown,
  isFinished,
  isSolved,
  letterPattern,
  maskTerm,
  shareText,
  wordOfTheDay,
} from '../../domain/dailyChallenge';
import { isVerbDefinition } from '../../domain/inflect';
import { EventType, Idea } from '../../domain/learningEvent';
import { words } from '../../domain/pronunciation';
import { LookupStatus } from '../../domain/word';
import { useLearning } from '../../context/LearningContext';
import { useLearningPath } from '../../context/LearningPathContext';
import { useDailyChallenge } from '../../hooks/useDailyChallenge';
import { useSpeechRecognition } from '../../hooks/useSpeechRecognition';
import { useWordImages } from '../../hooks/useWordImages';
import { useWordLookup } from '../../hooks/useWordLookup';
import { Bi, BiLabel, HelpLine } from '../../i18n/Help';
import PronounceButton from '../PronounceButton';
import { speechError } from '../pronunciation/speechErrors';
import WordDetails from '../WordDetails';

/** First dictionary example of the word, if any. */
const exampleOf = (word) =>
  (word?.meanings ?? []).flatMap((m) => m.definitions.map((d) => d.example)).find(Boolean) ?? null;

/** Word built from the vocabulary list when the dictionary does not have it. */
const wordFromEntry = (term, definition) => ({
  word: term,
  phonetic: null,
  audioUrl: null,
  meanings: [{ partOfSpeech: '', definitions: [{ text: definition, example: null }], synonyms: [], antonyms: [] }],
  sourceUrls: [],
});

/** Pictogram hint, without the word in its text or caption. */
function PictureHint({ term, definition }) {
  const { image } = useWordImages(term, {
    source: 'daily',
    partOfSpeech: isVerbDefinition(definition) ? 'verb' : undefined,
    definition: definition || undefined,
  });
  if (!image) return null;
  const credit = `${image.author} · ${image.license}`;
  return (
    <figure className="word-image mb-0">
      <img
        src={image.url}
        alt="Picture hint"
        className={`word-image-img${image.source === 'arasaac' ? ' word-image-img--pictogram' : ''}`}
      />
      <figcaption className="word-image-credit text-truncate" title={credit}>
        <a href={image.pageUrl} target="_blank" rel="noreferrer">
          {credit}
        </a>
      </figcaption>
    </figure>
  );
}

/** Text field plus an optional microphone that fills it (P15: type it or say it). */
function GuessForm({ onGuess, attemptsLeftCount }) {
  const [text, setText] = useState('');
  const heard = useRef(null);
  const { mode, listen } = useSpeechRecognition();
  const [mic, setMic] = useState({ status: 'idle' });
  const canSpeak = mode !== 'unavailable' && mode !== 'checking';

  async function sayIt() {
    setMic({ status: 'listening' });
    const result = await listen({ onInstalling: () => setMic({ status: 'installing' }) });
    if (result.status !== 'ok') {
      setMic({ status: 'error', ...speechError(result.code) });
      return;
    }
    const value = words(result.alternatives[0] ?? '').join(' ');
    heard.current = value;
    setText(value);
    setMic({ status: 'idle' });
  }

  async function submit(event) {
    event.preventDefault();
    if (!words(text).length) return;
    const by = heard.current !== null && words(text).join(' ') === heard.current ? 'voice' : 'typed';
    await onGuess(text, by);
    heard.current = null;
    setText('');
  }

  const listening = mic.status === 'listening' || mic.status === 'installing';

  return (
    <Form onSubmit={submit} className="mt-3">
      <div className="d-flex flex-wrap gap-2">
        <Form.Control
          className="w-auto flex-grow-1"
          style={{ maxWidth: '18rem' }}
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-label="Your guess"
          placeholder="Type the word"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
        />
        {canSpeak && (
          <Button variant="outline-primary" onClick={sayIt} disabled={listening} aria-label="Say your guess">
            {listening ? <Spinner size="sm" animation="grow" aria-hidden="true" /> : <MicFill aria-hidden="true" />}
          </Button>
        )}
        <Button type="submit" disabled={!words(text).length}>
          <BiLabel id="daily.guess">Guess</BiLabel>
        </Button>
      </div>
      <Bi id="daily.attemptsLeft" vars={{ n: attemptsLeftCount }} className="small text-muted mt-1 mb-0" helpClassName="mb-0">
        {attemptsLeftCount} {attemptsLeftCount === 1 ? 'try' : 'tries'} left
      </Bi>
      {mic.status === 'listening' && (
        <p className="small text-muted mb-0" role="status">
          <BiLabel id="daily.listening">Listening… say your guess</BiLabel>
        </p>
      )}
      {mic.status === 'installing' && (
        <p className="small text-muted mb-0" role="status">
          <BiLabel id="say.installing">Downloading the speech model…</BiLabel>
        </p>
      )}
      {mic.status === 'error' && (
        <p className="small text-danger mb-0" role="status">
          {mic.text}
          <HelpLine id={mic.help} />
        </p>
      )}
      {mode === 'cloud' && canSpeak && (
        <p className="small text-muted mb-0">
          In this browser your voice is sent to Google to be recognized.
          <HelpLine id="say.cloud" />
        </p>
      )}
    </Form>
  );
}

function ShareButton({ challenge }) {
  const { record } = useLearning();
  const [status, setStatus] = useState(null);
  const text = shareText(challenge, { url: `${globalThis.location?.origin ?? ''}/daily` });

  async function share() {
    try {
      if (navigator.share) await navigator.share({ text });
      else await navigator.clipboard.writeText(text);
      setStatus(navigator.share ? 'shared' : 'copied');
      await record({ idea: Idea.DAILY, type: EventType.DAILY_SHARED, meta: { solved: isSolved(challenge) } });
    } catch (error) {
      if (error?.name !== 'AbortError') setStatus('failed');
    }
  }

  return (
    <div className="mt-3">
      <pre className="daily-share small bg-body-tertiary border rounded p-2 mb-2" data-testid="share-text">
        {text}
      </pre>
      <Button variant="outline-primary" onClick={share}>
        <Share className="me-1" aria-hidden="true" />
        <BiLabel id="daily.share">Share result</BiLabel>
      </Button>
      {status === 'copied' && (
        <span className="ms-2 text-success" role="status">
          Copied!
          <HelpLine id="daily.copied" />
        </span>
      )}
      {status === 'failed' && (
        <span className="ms-2 text-danger" role="status">
          Could not copy the result.
          <HelpLine id="daily.copyFailed" />
        </span>
      )}
    </div>
  );
}

function Result({ challenge, entry, found, savedWords }) {
  const solved = isSolved(challenge);
  const saved = savedWords.isSaved(challenge.term);
  const [busy, setBusy] = useState(false);

  async function learn() {
    setBusy(true);
    await savedWords.save(found ?? wordFromEntry(challenge.term, entry?.definition ?? ''), {
      idea: Idea.DAILY,
      meta: { source: 'daily', rank: challenge.rank },
    });
    setBusy(false);
  }

  return (
    <>
      <Alert variant={solved ? 'success' : 'secondary'} className="mt-3 mb-3">
        {solved ? (
          <Bi id="daily.solved" vars={{ n: challenge.guesses.length, max: MAX_ATTEMPTS }} className="mb-0" helpClassName="mb-0">
            You got it in {challenge.guesses.length} of {MAX_ATTEMPTS} tries!
          </Bi>
        ) : (
          <Bi id="daily.failed" className="mb-0" helpClassName="mb-0">
            Not this time. Here is today&apos;s word:
          </Bi>
        )}
      </Alert>
      <h2 className="h3 mb-1">
        <PronounceButton text={challenge.term} audioUrl={found?.audioUrl ?? null} size={24} />
        {challenge.term}
      </h2>
      {entry?.definition && <p className="lead mb-2">{entry.definition}</p>}
      {found && (
        <details className="mb-3">
          <summary>
            <BiLabel id="learn.moreMeanings">More meanings and examples</BiLabel>
          </summary>
          <WordDetails word={found} showHeader={false} />
        </details>
      )}
      {saved ? (
        <p className="text-success mb-0">
          <CheckCircleFill className="me-1" aria-hidden="true" />
          <BiLabel id="daily.inCollection">In your words</BiLabel>
        </p>
      ) : (
        <Button onClick={learn} disabled={busy}>
          <BiLabel id="learn.learnIt">Learn it</BiLabel>
        </Button>
      )}
      <ShareButton challenge={challenge} />
      <Bi id="daily.tomorrow" className="text-muted mt-3 mb-0">
        Come back tomorrow for a new word.
      </Bi>
    </>
  );
}

/** Daily challenge (#3, US-005): one secret word a day, guessed with hints. */
export default function DailyPage({ savedWords }) {
  const path = useLearningPath();
  const daily = useDailyChallenge();
  const { loadList } = path;
  const { search, result } = useWordLookup();
  const { challenge, start } = daily;

  useEffect(() => {
    loadList();
  }, [loadList]);

  // The secret word is chosen once a day, after the user's words have loaded (S4).
  const canChoose = path.ready && !daily.loading && !savedWords.loading && !challenge;
  const [noWord, setNoWord] = useState(false);
  const choosing = useRef(false);
  useEffect(() => {
    if (!canChoose || choosing.current) return;
    choosing.current = true;
    const pool = candidates(path.list, {
      startRank: path.state.placement?.startRank,
      exclude: [...savedWords.words.map((w) => w.word), ...path.state.known],
    });
    const entry = wordOfTheDay(daily.today, pool);
    if (entry) start(entry);
    else setNoWord(true);
  }, [canChoose, path.list, path.state, savedWords.words, daily.today, start]);

  const term = challenge?.term;
  useEffect(() => {
    if (term) search(term);
  }, [term, search]);

  if (path.error) {
    return (
      <Alert variant="danger">
        {path.error}
        <HelpLine id="learn.loadError" />
      </Alert>
    );
  }
  if (noWord) {
    return (
      <Alert variant="success">
        You already know every word in the list. Impressive!
        <HelpLine id="daily.noWord" />
      </Alert>
    );
  }
  if (!challenge) return <Spinner animation="border" role="status" aria-label="Loading the daily word" />;

  const entry = path.list?.find((w) => w.term === challenge.term) ?? null;
  const found = result?.status === LookupStatus.FOUND && result.word.word === challenge.term ? result.word : null;
  const hints = hintsShown(challenge);
  const finished = isFinished(challenge);
  const example = maskTerm(exampleOf(found), challenge.term);

  return (
    <section aria-label="Daily word">
      <Bi id="daily.title" as="h1" className="h3 mb-0" helpClassName="mb-3">
        Daily word
      </Bi>
      <Card className="shadow-sm">
        <Card.Body>
          {finished ? (
            <Result challenge={challenge} entry={entry} found={found} savedWords={savedWords} />
          ) : (
            <>
              <Bi id="daily.intro" vars={{ max: MAX_ATTEMPTS }} className="text-muted mb-0">
                Guess today&apos;s secret word. You have {MAX_ATTEMPTS} tries; each miss gives you a hint.
              </Bi>
              <p className="lead mt-3 mb-2" data-testid="daily-definition">
                {maskTerm(entry?.definition, challenge.term) || 'No definition available.'}
              </p>
              <p
                className="daily-letters fs-3 font-monospace mb-1"
                aria-label={`${challenge.term.length} letters${hints.includes('firstLetter') ? `, starts with ${challenge.term[0]}` : ''}`}
              >
                {letterPattern(challenge.term, { firstLetter: hints.includes('firstLetter') })}
              </p>
              <Bi id="daily.letters" vars={{ n: challenge.term.length }} className="small text-muted mb-2">
                {challenge.term.length} letters
              </Bi>

              {hints.length > 0 && (
                <div className="daily-hints mb-2" aria-label="Hints">
                  {hints.includes('audio') && (
                    <div className="mb-2">
                      <PronounceButton text={challenge.term} audioUrl={found?.audioUrl ?? null} label="Listen to the word" />
                      <BiLabel id="daily.hint.audio">Hint 1: listen to the word</BiLabel>
                    </div>
                  )}
                  {hints.includes('firstLetter') && (
                    <div className="mb-2">
                      <BiLabel id="daily.hint.firstLetter" vars={{ letter: challenge.term[0] }}>
                        Hint 2: it starts with &quot;{challenge.term[0]}&quot;
                      </BiLabel>
                    </div>
                  )}
                  {hints.includes('picture') && (
                    <div className="mb-2" data-testid="picture-hint">
                      <BiLabel id="daily.hint.picture">Hint 3: a picture or an example</BiLabel>
                      <div className="d-flex flex-column flex-sm-row align-items-start gap-3 mt-1">
                        <PictureHint term={challenge.term} definition={entry?.definition ?? ''} />
                        {example && <blockquote className="mb-0">“{example}”</blockquote>}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {challenge.guesses.length > 0 && (
                <ul className="list-unstyled mb-0" aria-label="Your guesses">
                  {challenge.guesses.map((g, i) => (
                    <li key={i} className="text-danger">
                      <XCircleFill className="me-1" aria-hidden="true" />
                      {g.text}
                    </li>
                  ))}
                </ul>
              )}

              <GuessForm onGuess={daily.guess} attemptsLeftCount={attemptsLeft(challenge)} />
            </>
          )}
        </Card.Body>
      </Card>
    </section>
  );
}
