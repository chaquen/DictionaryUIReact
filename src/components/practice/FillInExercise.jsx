import { useCallback, useEffect, useState } from 'react';
import Button from 'react-bootstrap/Button';
import { CheckCircleFill, XCircleFill } from 'react-bootstrap-icons';
import { EventType, Idea } from '../../domain/learningEvent';
import { blanksIn } from '../../domain/practice';
import { useLearning } from '../../context/LearningContext';
import { Bi, BiLabel, HelpLine } from '../../i18n/Help';
import SpanishHelp from '../common/SpanishHelp';
import { AiError, Highlighted, Thinking, shuffled } from './common';

/** Fill in the blank (#7): the AI writes a sentence with one of your words; you pick the missing word. */
export default function FillInExercise({ words, tutor }) {
  const { record } = useLearning();
  const [index, setIndex] = useState(0);
  const [state, setState] = useState({ status: 'loading' });
  const word = words[index % words.length];

  const load = useCallback(async () => {
    setState({ status: 'loading' });
    const result = await tutor.fillInSentence({ term: word.term, definition: word.definition });
    if (result.status !== 'ok') {
      setState({ status: 'error', code: result.code });
      return;
    }
    const others = shuffled(words.filter((w) => w.term !== word.term)).slice(0, 3);
    setState({ status: 'ready', sentence: result.sentence, options: shuffled([word, ...others].map((w) => w.term)) });
  }, [tutor, word, words]);

  useEffect(() => {
    load();
  }, [load]);

  async function choose(term) {
    const correct = term === word.term;
    setState((s) => ({ ...s, status: 'answered', chosen: term, correct }));
    await record({
      idea: Idea.EXERCISES,
      type: EventType.EXERCISE_DONE,
      term: word.term,
      correct,
      meta: { kind: 'fill_in', chosen: term },
    });
  }

  if (state.status === 'loading') return <Thinking>Writing a sentence with one of your words…</Thinking>;
  if (state.status === 'error') return <AiError code={state.code} onRetry={load} />;

  return (
    <div data-testid="fill-in">
      <Bi id="practice.fillIn.instructions" className="text-muted mb-2">
        Choose the word that completes the sentence.
      </Bi>
      <p className="lead" data-testid="fill-in-sentence">
        {state.status === 'answered' ? (
          <Highlighted text={state.sentence} terms={[word.term]} />
        ) : (
          blanksIn(state.sentence, [word.term]).map((part) => ('blank' in part ? '_____' : part.text)).join('')
        )}
      </p>
      <div className="d-flex flex-wrap gap-2 mb-2" role="group" aria-label="Options">
        {state.options.map((term) => (
          <Button
            key={term}
            variant={
              state.status !== 'answered'
                ? 'outline-primary'
                : term === word.term
                  ? 'success'
                  : term === state.chosen
                    ? 'danger'
                    : 'outline-secondary'
            }
            disabled={state.status === 'answered'}
            onClick={() => choose(term)}
          >
            {term}
          </Button>
        ))}
      </div>
      {state.status === 'answered' && (
        <>
          <p className={state.correct ? 'text-success' : 'text-danger'} role="status">
            {state.correct ? (
              <>
                <CheckCircleFill className="me-1" aria-hidden="true" />
                Right!
                <HelpLine id="practice.right" />
              </>
            ) : (
              <>
                <XCircleFill className="me-1" aria-hidden="true" />
                The word was &quot;{word.term}&quot;.
                <HelpLine id="practice.fillIn.wrong" vars={{ term: word.term }} />
              </>
            )}
          </p>
          <SpanishHelp text={state.sentence} term={word.term} />
          <Button className="mt-2" onClick={() => setIndex((i) => i + 1)}>
            <BiLabel id="practice.next">Next</BiLabel>
          </Button>
        </>
      )}
    </div>
  );
}
