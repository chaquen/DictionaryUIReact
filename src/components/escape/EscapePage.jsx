import { Suspense, lazy, useMemo, useRef, useState } from 'react';
import Badge from 'react-bootstrap/Badge';
import Button from 'react-bootstrap/Button';
import Card from 'react-bootstrap/Card';
import Form from 'react-bootstrap/Form';
import ProgressBar from 'react-bootstrap/ProgressBar';
import { CheckCircleFill, Lightbulb } from 'react-bootstrap-icons';
import scenario from '../../data/escapeRoom/zibShip.json';
import {
  MISSES_BEFORE_HINT,
  act,
  aiChoices,
  describe,
  describeKey,
  fromChoice,
  hint,
  interpret,
  isDark,
  isEscaped,
  newWords,
  roomKey,
  startRoom,
  visibleObjects,
} from '../../domain/escapeRoom';
import { EventType, Idea } from '../../domain/learningEvent';
import { pickPracticeWords } from '../../domain/practice';
import { LookupStatus } from '../../domain/word';
import { useLearning } from '../../context/LearningContext';
import { useRepositories } from '../../context/RepositoryContext';
import { useAiTutor } from '../../hooks/useAiTutor';
import { Bi, BiLabel, HelpLine, useHelp } from '../../i18n/Help';
import { Highlighted, Thinking } from '../practice/common';

/** The 3D scene is loaded only when needed: three.js is big. */
const ShipScene = lazy(() => import('./ShipScene'));

/** WebGL is needed for the 3D scene; without it the room is played with the list of things. */
const hasWebGL = () => {
  if (typeof window === 'undefined' || !('WebGLRenderingContext' in window)) return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
};

/** How many of the learner's words Zib may use in a line. */
const ZIB_WORDS = 3;

/** Word built from the room's simple definition when the dictionary does not have it. */
const wordFromRoom = ({ term, definition }) => ({
  word: term,
  phonetic: null,
  audioUrl: null,
  meanings: [{ partOfSpeech: '', definitions: [{ text: definition, example: null }], synonyms: [], antonyms: [] }],
  sourceUrls: [],
});

const capitalize = (text) => `${text[0].toUpperCase()}${text.slice(1)}`;

/**
 * Help line (FR-017) for a text of the room, made of one or more catalog keys
 * (`RoomResult.help`). Nothing when the help is off.
 */
function RoomHelp({ refs, className = '' }) {
  const { lang, help } = useHelp();
  const parts = (refs ?? [])
    .map((ref) => (typeof ref === 'string' ? { id: ref } : ref))
    .map(({ id, vars, suffix = '' }) => {
      const text = help(id, vars);
      return text ? `${text}${suffix}` : null;
    })
    .filter(Boolean);
  if (parts.length === 0) return null;
  return (
    <span className={`bi-help d-block ${className}`} lang={lang}>
      {capitalize(parts.join(' '))}
    </span>
  );
}

/** Name of a thing with its translation, when it says something new ("flashlight · linterna", but "Zib"). */
function ThingName({ object }) {
  const { help } = useHelp();
  const id = roomKey(scenario, `name.${object.id}`);
  return help(id)?.toLowerCase() === object.name.toLowerCase() ? object.name : <BiLabel id={id}>{object.name}</BiLabel>;
}

function Zib({ children }) {
  return (
    <div className="d-flex align-items-start gap-2 mt-1">
      <span className="fs-4 lh-1" aria-hidden="true">
        👽
      </span>
      <div className="companion-bubble border rounded-3 px-2 py-1 bg-body-tertiary small">
        <span className="visually-hidden">Zib says: </span>
        {children}
      </div>
    </div>
  );
}

function LogEntry({ entry, words }) {
  return (
    <li className="mb-3">
      {entry.command && (
        <p className="mb-1 fw-semibold">
          <span aria-hidden="true">&gt; </span>
          {entry.command}
          {entry.viaAi && (
            <Badge bg="info" text="dark" className="ms-2 fw-normal">
              <BiLabel id="escape.understoodByAi">understood by the AI</BiLabel>
            </Badge>
          )}
        </p>
      )}
      {entry.text && (
        <p className="mb-1">
          {entry.text}
          <RoomHelp refs={entry.help} />
        </p>
      )}
      {entry.zib && (
        <Zib>
          {entry.zib}
          <RoomHelp refs={[entry.zibHelp].filter(Boolean)} />
        </Zib>
      )}
      {entry.zibPending && <Thinking>Zib is thinking…</Thinking>}
      {entry.aiLine && (
        <Zib>
          <Highlighted text={entry.aiLine} terms={words} />
        </Zib>
      )}
    </li>
  );
}

function AiOffer({ ai }) {
  if (ai.status === 'available') {
    return (
      <Bi id="escape.ai.on" className="small text-muted mb-0">
        The on-device AI helps Zib understand you and talk with your words.
      </Bi>
    );
  }
  if (ai.status === 'downloading') {
    const percent = Math.round((ai.progress ?? 0) * 100);
    return <ProgressBar animated now={percent} label={`${percent} %`} aria-label="Downloading the AI model" />;
  }
  if (ai.status === 'downloadable') {
    return (
      <div className="small">
        <Bi id="escape.ai.offer" className="text-muted mb-1">
          Optional: download the AI built into Chrome so Zib understands more ways of saying things.
        </Bi>
        <Button size="sm" variant="outline-secondary" onClick={ai.prepare}>
          <BiLabel id="practice.download">Download the AI model</BiLabel>
        </Button>
      </div>
    );
  }
  return null;
}

function SaveWords({ savedWords }) {
  const { wordLookup } = useRepositories();
  const [busy, setBusy] = useState(null);
  const savedTerms = savedWords.words.map((w) => w.word);
  const toSave = newWords(scenario, savedTerms);

  async function learn(entry) {
    setBusy(entry.term);
    let found = null;
    try {
      const result = await wordLookup.findByTerm(entry.term);
      if (result?.status === LookupStatus.FOUND) found = result.word;
    } catch {
      // The room's own definition is enough.
    }
    await savedWords.save(found ?? wordFromRoom(entry), { idea: Idea.ESCAPE, meta: { source: 'escape', room: scenario.id } });
    setBusy(null);
  }

  return (
    <Card className="mt-3">
      <Card.Body>
        <Card.Title as="h2" className="h5">
          <BiLabel id="escape.words.title">Words from the ship</BiLabel>
        </Card.Title>
        {toSave.length === 0 && (
          <Bi id="escape.words.allSaved" className="text-success mb-2">
            All the words of the room are in your collection.
          </Bi>
        )}
        <ul className="list-unstyled mb-0">
          {scenario.words.map((w) => {
            const saved = !toSave.includes(w);
            return (
              <li key={w.term} className="d-flex flex-wrap align-items-center gap-2 mb-2">
                <strong>{w.term}</strong>
                <span className="text-muted small flex-grow-1">{w.definition}</span>
                {saved ? (
                  <span className="text-success small">
                    <CheckCircleFill className="me-1" aria-hidden="true" />
                    <BiLabel id="daily.inCollection">In your words</BiLabel>
                  </span>
                ) : (
                  <Button size="sm" onClick={() => learn(w)} disabled={busy !== null} aria-label={`Learn ${w.term}`}>
                    <BiLabel id="learn.learnIt">Learn it</BiLabel>
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      </Card.Body>
    </Card>
  );
}

/** Escape room PoC (#16, US-003): help Zib fix the ship by writing what to do in English. */
export default function EscapePage({ savedWords }) {
  const learning = useLearning();
  const ai = useAiTutor();
  const [state, setState] = useState(null);
  const [log, setLog] = useState([]);
  const [selected, setSelected] = useState(null);
  const [command, setCommand] = useState('');
  const [thinking, setThinking] = useState(false);
  const [webgl] = useState(hasWebGL);
  const aiCommands = useRef(0);
  const nextId = useRef(0);
  const logEnd = useRef(null);

  // Words Zib may use: the ones the learner fails most (as in Practice).
  const userWords = useMemo(
    () => pickPracticeWords(savedWords.words.map((w) => w.word), learning.cards).slice(0, ZIB_WORDS),
    [savedWords.words, learning.cards],
  );

  const aiReady = ai.status === 'available';

  function updateEntry(id, change) {
    setLog((entries) => entries.map((e) => (e.id === id ? { ...e, ...change } : e)));
  }

  /**
   * Adds a turn to the log. Zib's scripted line shows at once; with the AI,
   * Zib then adds a line of their own with the learner's words (it never
   * replaces the hint, and the player never waits for it).
   */
  function addEntry({ command: said = null, result, viaAi = false }) {
    const id = nextId.current++;
    const wantsZib = Boolean(result.zib) && aiReady;
    setLog((entries) => [
      ...entries,
      { id, command: said, text: result.text, help: result.help, viaAi, zib: result.zib ?? null, zibHelp: result.zibHelp, zibPending: wantsZib },
    ]);
    setTimeout(() => logEnd.current?.scrollIntoView?.({ block: 'nearest' }), 0);
    if (!wantsZib) return;
    const situation =
      result.type === 'hint'
        ? `The learner is stuck. You already told them: "${result.zib}". Now encourage them with one short sentence.`
        : `${result.text} You already said: "${result.zib}". Now add one short, funny comment.`;
    ai.tutor.escapeLine({ situation, words: userWords }).then((answer) =>
      updateEntry(id, answer.status === 'ok' && answer.line !== result.zib ? { aiLine: answer.line, zibPending: false } : { zibPending: false }),
    );
  }

  async function finishIfEscaped(next) {
    if (!isEscaped(scenario, next)) return;
    await learning.record({
      idea: Idea.ESCAPE,
      type: EventType.ESCAPE_COMPLETED,
      term: null,
      correct: next.hints === 0,
      meta: { room: scenario.id, moves: next.moves, hints: next.hints, aiCommands: aiCommands.current },
    });
  }

  async function start() {
    aiCommands.current = 0;
    setState(startRoom());
    setLog([{ id: nextId.current++, text: scenario.intro, help: [roomKey(scenario, 'intro')] }]);
    setSelected(null);
    await learning.record({ idea: Idea.ESCAPE, type: EventType.ESCAPE_STARTED, term: null, meta: { room: scenario.id } });
  }

  async function submit(event) {
    event.preventDefault();
    const said = command.trim();
    if (!said || thinking) return;
    setCommand('');
    let interpretation = interpret(scenario, state, { text: said, objectId: selected });
    let viaAi = false;
    // Only a thing without a verb: the learner is asked for the verb (the AI does not guess it).
    if (interpretation.kind === 'unknown' && !interpretation.noVerb && aiReady) {
      setThinking(true);
      const object = scenario.objects.find((o) => o.id === (interpretation.objectId ?? selected));
      const answer = await ai.tutor.interpretCommand({ command: said, object: object?.name ?? null, choices: aiChoices(scenario, state) });
      setThinking(false);
      if (answer.status === 'ok' && answer.choice !== 'none') {
        interpretation = fromChoice(scenario, answer.choice, interpretation.objectId ?? selected);
        viaAi = interpretation.kind !== 'unknown';
        if (viaAi) aiCommands.current += 1;
      }
    }
    const turn = act(scenario, state, interpretation);
    setState(turn.state);
    addEntry({ command: said, result: turn.result, viaAi });
    await finishIfEscaped(turn.state);
  }

  function askHint() {
    const turn = hint(scenario, state);
    setState(turn.state);
    addEntry({ result: turn.result });
  }

  function select(objectId) {
    if (objectId === selected) return;
    setSelected(objectId);
    if (state && !isEscaped(scenario, state)) {
      const object = scenario.objects.find((o) => o.id === objectId);
      addEntry({
        result: {
          type: 'look',
          text: `${capitalize(object.name)}: ${describe(scenario, state, objectId)}`,
          help: [{ id: roomKey(scenario, `name.${objectId}`), suffix: ':' }, describeKey(scenario, state, objectId)],
        },
      });
    }
  }

  const header = (
    <>
      <h1 className="h3 mb-1">
        <BiLabel id="escape.title">Zib&apos;s ship</BiLabel>
      </h1>
      <Bi id="escape.subtitle" className="text-muted mb-3">
        An escape room: write in English what you want to do.
      </Bi>
    </>
  );

  if (!state) {
    return (
      <div data-testid="escape-room">
        {header}
        <Card className="shadow-sm">
          <Card.Body>
            <Bi id={roomKey(scenario, 'intro')} className="lead mb-1" helpClassName="mb-3">
              {scenario.intro}
            </Bi>
            <h2 className="h6 mb-1">
              <BiLabel id="escape.goalTitle">Your mission</BiLabel>
            </h2>
            <Bi id="escape.goal" className="mb-1" helpClassName="mb-3">
              Fix the ship so Zib can fly home. There are {scenario.steps.length} things to do, one after the other.
            </Bi>
            <h2 className="h6 mb-1">
              <BiLabel id="escape.howToTitle">How to play</BiLabel>
            </h2>
            <ol className="mb-3 ps-3">
              <li>
                <Bi id="escape.howTo.click" className="mb-0" helpClassName="mb-1">
                  Click a thing in the ship (or its name) to look at it.
                </Bi>
              </li>
              <li>
                <Bi id="escape.howTo.write" className="mb-0" helpClassName="mb-1">
                  Write in English what to do with it: a verb and the thing, like &quot;turn on the flashlight&quot;.
                </Bi>
              </li>
              <li>
                <Bi id="escape.howTo.progress" className="mb-0" helpClassName="mb-1">
                  Each good action fixes a part of the ship and shows you the next one.
                </Bi>
              </li>
              <li>
                <Bi id="escape.howTo.hint" className="mb-0" helpClassName="mb-1">
                  If you do not know what to do, ask Zib for a hint.
                </Bi>
              </li>
            </ol>
            <Button onClick={start}>
              <BiLabel id="escape.start">Start</BiLabel>
            </Button>
          </Card.Body>
        </Card>
      </div>
    );
  }

  const escaped = isEscaped(scenario, state);
  const dark = isDark(scenario, state);
  const visible = visibleObjects(scenario, state);
  const selectedObject = scenario.objects.find((o) => o.id === selected);
  const stuck = state.misses >= MISSES_BEFORE_HINT;

  return (
    <div data-testid="escape-room">
      {header}
      <div className="mb-3">
        <ProgressBar
          now={(state.done.length / scenario.steps.length) * 100}
          variant="success"
          style={{ height: '0.5rem' }}
          aria-label="Ship repaired"
        />
        <p className="small text-muted mb-0 mt-1">
          Ship repaired: {state.done.length} of {scenario.steps.length}
          <HelpLine id="escape.progress" vars={{ done: state.done.length, total: scenario.steps.length }} />
        </p>
      </div>
      <div className="row g-3">
        <div className="col-lg-7">
          {webgl && (
            <div className="escape-scene rounded-3 overflow-hidden border mb-2">
              <Suspense fallback={<Thinking>Loading the ship…</Thinking>}>
                <ShipScene
                  visible={visible.map((o) => o.id)}
                  done={state.done}
                  dark={dark}
                  escaped={escaped}
                  selected={selected}
                  onSelect={select}
                  names={Object.fromEntries(scenario.objects.map((o) => [o.id, o.name]))}
                />
              </Suspense>
            </div>
          )}
          <div className="mb-2" role="group" aria-label="Things in the ship">
            <span className="small text-muted me-2">
              <BiLabel id="escape.things">Things in the ship:</BiLabel>
            </span>
            {visible.map((o) => (
              <Button
                key={o.id}
                size="sm"
                variant={selected === o.id ? 'primary' : 'outline-primary'}
                className="me-1 mb-1"
                aria-pressed={selected === o.id}
                onClick={() => select(o.id)}
              >
                <ThingName object={o} />
              </Button>
            ))}
            {dark && (
              <Bi id="escape.dark" className="small text-muted mb-0">
                It is dark: you only see what is next to you.
              </Bi>
            )}
          </div>
          {!escaped && (
            <Form onSubmit={submit} className="d-flex gap-2">
              <Form.Control
                value={command}
                onChange={(e) => setCommand(e.target.value)}
                placeholder={
                  selectedObject?.id === 'zib'
                    ? 'What do you say to Zib?'
                    : selectedObject
                      ? `What do you do with the ${selectedObject.name}?`
                      : 'What do you do?'
                }
                aria-label="What do you do?"
                disabled={thinking}
                autoComplete="off"
              />
              <Button type="submit" disabled={!command.trim() || thinking}>
                <BiLabel id="escape.do">Do it</BiLabel>
              </Button>
            </Form>
          )}
          {!escaped && (
            <Bi id="escape.tip" className="small text-muted mt-1 mb-0" helpClassName="mb-0 small">
              Write a verb and a thing: &quot;open the drawer&quot;, &quot;look at the map&quot;.
            </Bi>
          )}
          {!escaped && (
            <div className="mt-2 d-flex flex-wrap align-items-center gap-2">
              <Button size="sm" variant={stuck ? 'warning' : 'outline-secondary'} onClick={askHint} disabled={thinking}>
                <Lightbulb className="me-1" aria-hidden="true" />
                <BiLabel id="escape.hint">Ask Zib for a hint</BiLabel>
              </Button>
              {stuck && (
                <span className="small text-muted">
                  Stuck? Zib can help.
                  <HelpLine id="escape.stuck" />
                </span>
              )}
            </div>
          )}
          <div className="mt-3">
            <AiOffer ai={ai} />
          </div>
        </div>
        <div className="col-lg-5">
          <ol className="list-unstyled escape-log mb-0" aria-live="polite" aria-label="What happens">
            {log.map((entry) => (
              <LogEntry key={entry.id} entry={entry} words={userWords} />
            ))}
            {thinking && (
              <li>
                <Thinking>Zib is trying to understand…</Thinking>
              </li>
            )}
            <li ref={logEnd} aria-hidden="true" />
          </ol>
        </div>
      </div>
      {escaped && (
        <>
          <div className="alert alert-success mt-3 mb-0" role="status">
            <Bi id="escape.escaped" vars={{ moves: state.moves, hints: state.hints }} className="mb-0" helpClassName="mb-0">
              You escaped in {state.moves} moves with {state.hints} hints!
            </Bi>
          </div>
          <SaveWords savedWords={savedWords} />
          <Button variant="outline-primary" className="mt-3" onClick={start}>
            <BiLabel id="escape.again">Play again</BiLabel>
          </Button>
        </>
      )}
    </div>
  );
}
