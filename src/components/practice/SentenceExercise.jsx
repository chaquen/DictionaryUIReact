import { useState } from 'react';
import Badge from 'react-bootstrap/Badge';
import Button from 'react-bootstrap/Button';
import Form from 'react-bootstrap/Form';
import { EventType, Idea } from '../../domain/learningEvent';
import { containsTerm } from '../../domain/practice';
import { useLearning } from '../../context/LearningContext';
import { Bi, BiLabel, HelpLine } from '../../i18n/Help';
import SpanishHelp from '../common/SpanishHelp';
import PronounceButton from '../PronounceButton';
import { AiError, Thinking } from './common';

const VERDICTS = {
  correct: { label: 'Correct', bg: 'success' },
  almost: { label: 'Almost', bg: 'warning' },
  incorrect: { label: 'Not quite', bg: 'danger' },
};

/** Write your own sentence (#7, US-006): the AI corrects it and explains why. */
export default function SentenceExercise({ words, tutor }) {
  const { record } = useLearning();
  const [index, setIndex] = useState(0);
  const [sentence, setSentence] = useState('');
  const [state, setState] = useState({ status: 'writing' });
  const word = words[index % words.length];

  async function check(event) {
    event.preventDefault();
    if (!containsTerm(sentence, word.term)) {
      setState({ status: 'missing' });
      return;
    }
    setState({ status: 'checking' });
    const result = await tutor.checkSentence({ term: word.term, definition: word.definition, sentence: sentence.trim() });
    if (result.status !== 'ok') {
      setState({ status: 'error', code: result.code });
      return;
    }
    setState({ ...result, status: 'checked' });
    await record({
      idea: Idea.EXERCISES,
      type: EventType.EXERCISE_DONE,
      term: word.term,
      correct: result.verdict !== 'incorrect',
      meta: { kind: 'sentence', verdict: result.verdict },
    });
  }

  function next() {
    setIndex((i) => i + 1);
    setSentence('');
    setState({ status: 'writing' });
  }

  const verdict = VERDICTS[state.verdict];

  return (
    <div data-testid="sentence-exercise">
      <h2 className="h4 mb-1">
        <PronounceButton text={word.term} audioUrl={word.audioUrl} />
        {word.term}
      </h2>
      <p className="text-muted mb-2">{word.definition}</p>
      <Bi id="practice.sentence.instructions" vars={{ term: word.term }} className="mb-2">
        Write your own sentence with &quot;{word.term}&quot;.
      </Bi>
      <Form onSubmit={check}>
        <Form.Control
          as="textarea"
          rows={2}
          value={sentence}
          onChange={(e) => {
            setSentence(e.target.value);
            if (state.status === 'missing') setState({ status: 'writing' });
          }}
          aria-label="Your sentence"
          disabled={state.status === 'checking' || state.status === 'checked'}
        />
        {state.status !== 'checked' && (
          <Button type="submit" className="mt-2" disabled={!sentence.trim() || state.status === 'checking'}>
            <BiLabel id="practice.check">Check</BiLabel>
          </Button>
        )}
      </Form>
      <div className="mt-2">
        {state.status === 'missing' && (
          <p className="text-danger mb-0" role="status">
            Use the word &quot;{word.term}&quot; in your sentence.
            <HelpLine id="practice.sentence.missing" vars={{ term: word.term }} />
          </p>
        )}
        {state.status === 'checking' && <Thinking>Checking your sentence…</Thinking>}
        {state.status === 'error' && <AiError code={state.code} onRetry={() => setState({ status: 'writing' })} />}
        {state.status === 'checked' && (
          <div data-testid="sentence-feedback">
            <Badge bg={verdict.bg} className="mb-2">
              <BiLabel id={`practice.verdict.${state.verdict}`}>{verdict.label}</BiLabel>
            </Badge>
            {state.corrected.trim() !== sentence.trim() && (
              <p className="mb-1">
                <span className="text-muted">
                  <BiLabel id="practice.sentence.better">Better:</BiLabel>
                </span>{' '}
                <strong>{state.corrected}</strong>
              </p>
            )}
            <p className="mb-1">{state.explanation}</p>
            <SpanishHelp text={state.explanation} />
            <Button className="mt-2" onClick={next}>
              <BiLabel id="practice.nextWord">Next word</BiLabel>
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
