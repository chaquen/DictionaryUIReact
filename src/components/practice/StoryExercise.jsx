import { useCallback, useEffect, useState } from 'react';
import Button from 'react-bootstrap/Button';
import Form from 'react-bootstrap/Form';
import { EventType, Idea } from '../../domain/learningEvent';
import { blanksIn } from '../../domain/practice';
import { useLearning } from '../../context/LearningContext';
import { Bi, BiLabel, HelpLine } from '../../i18n/Help';
import SpanishHelp from '../common/SpanishHelp';
import { AiError, Highlighted, Thinking } from './common';

/** Words in each story. */
export const STORY_SIZE = 4;

/** Mini story (#7, FR-004): the AI writes a story with several of your words; you fill in the blanks. */
export default function StoryExercise({ words, tutor }) {
  const { record } = useLearning();
  const [round, setRound] = useState(0);
  const [state, setState] = useState({ status: 'loading' });
  const [answers, setAnswers] = useState({});

  const load = useCallback(async () => {
    setState({ status: 'loading' });
    setAnswers({});
    const start = (round * STORY_SIZE) % words.length;
    const terms = [...words.slice(start), ...words.slice(0, start)].slice(0, STORY_SIZE).map((w) => w.term);
    const result = await tutor.writeStory({ terms });
    setState(result.status === 'ok' ? { ...result, status: 'ready' } : { status: 'error', code: result.code });
  }, [tutor, words, round]);

  useEffect(() => {
    load();
  }, [load]);

  if (state.status === 'loading') return <Thinking>Writing a story with your words…</Thinking>;
  if (state.status === 'error') return <AiError code={state.code} onRetry={load} />;

  const parts = blanksIn(state.story, state.terms);
  const blanks = parts.map((p, i) => ('blank' in p ? i : null)).filter((i) => i !== null);
  const checked = state.status === 'checked';
  const right = blanks.filter((i) => answers[i] === parts[i].blank).length;

  async function check() {
    setState((s) => ({ ...s, status: 'checked' }));
    await record({
      idea: Idea.EXERCISES,
      type: EventType.EXERCISE_DONE,
      term: null,
      correct: right === blanks.length,
      meta: { kind: 'story', terms: state.terms, right, total: blanks.length },
    });
  }

  return (
    <div data-testid="story-exercise">
      <Bi id="practice.story.instructions" className="text-muted mb-2">
        Read the story and choose the missing words.
      </Bi>
      <h2 className="h5">{state.title}</h2>
      {checked ? (
        <p className="lead">
          <Highlighted text={state.story} terms={state.terms} />
        </p>
      ) : (
        <p className="lead lh-lg">
          {parts.map((part, i) =>
            'blank' in part ? (
              <Form.Select
                key={i}
                size="sm"
                className="d-inline-block w-auto mx-1"
                aria-label={`Blank ${blanks.indexOf(i) + 1}`}
                value={answers[i] ?? ''}
                onChange={(e) => setAnswers((a) => ({ ...a, [i]: e.target.value }))}
              >
                <option value="">…</option>
                {state.terms.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </Form.Select>
            ) : (
              <span key={i}>{part.text}</span>
            ),
          )}
        </p>
      )}
      {checked ? (
        <>
          <Bi id="practice.story.result" vars={{ right, total: blanks.length }} className="fw-semibold mb-1" role="status">
            {right} of {blanks.length} right.
          </Bi>
          <SpanishHelp text={state.story} />
          <Button className="mt-2" onClick={() => setRound((r) => r + 1)}>
            <BiLabel id="practice.story.new">New story</BiLabel>
          </Button>
        </>
      ) : (
        <>
          <Button onClick={check} disabled={blanks.some((i) => !answers[i])}>
            <BiLabel id="practice.check">Check</BiLabel>
          </Button>
          {blanks.some((i) => !answers[i]) && (
            <small className="text-muted ms-2">
              Fill in every blank first.
              <HelpLine id="practice.story.fillAll" />
            </small>
          )}
        </>
      )}
    </div>
  );
}
