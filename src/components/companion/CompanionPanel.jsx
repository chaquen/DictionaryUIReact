import { useEffect, useState } from 'react';
import Badge from 'react-bootstrap/Badge';
import Button from 'react-bootstrap/Button';
import Form from 'react-bootstrap/Form';
import Spinner from 'react-bootstrap/Spinner';
import { EventType, Idea } from '../../domain/learningEvent';
import { askAgainOn, companionWord, nextCompanionDate } from '../../domain/practice';
import { normalizeTerm } from '../../domain/word';
import { words as wordsOf } from '../../domain/pronunciation';
import { useLearning } from '../../context/LearningContext';
import { useRepositories } from '../../context/RepositoryContext';
import { Bi, BiLabel, HelpLine, useHelp } from '../../i18n/Help';
import { helpLanguage } from '../../i18n/languages';
import { inDaysText } from '../../utils/relativeTime';
import SpanishHelp from '../common/SpanishHelp';
import { AiError, Thinking } from '../practice/common';

const SCORES = {
  great: { label: 'Great explanation', bg: 'success' },
  good: { label: 'Good explanation', bg: 'primary' },
  weak: { label: 'Needs work', bg: 'warning' },
};

/** Explanations need a few words, not just the word itself. */
const MIN_EXPLANATION_WORDS = 3;

function Zib({ children }) {
  return (
    <div className="d-flex align-items-start gap-2 mb-2">
      <span className="companion-avatar fs-1 lh-1" aria-hidden="true">
        👽
      </span>
      <div className="companion-bubble border rounded-3 px-3 py-2 bg-body-tertiary">{children}</div>
    </div>
  );
}

/**
 * Companion (#9, US-007): Zib, a curious alien, asks you to explain your
 * words, rates the explanation, suggests how to improve it and asks again
 * later (P16: weak → tomorrow, good → in a week, great → in a month).
 *
 * @param {{ words: Array<{ term: string, definition: string }>, tutor: import('../../repositories/contracts').AiTutorRepository }} props
 */
export default function CompanionPanel({ words, tutor }) {
  const { companion } = useRepositories();
  const learning = useLearning();
  const { lang } = useHelp();
  const helpLocale = helpLanguage(lang)?.code ?? 'en-US';
  const [memory, setMemory] = useState(null);
  const [current, setCurrent] = useState(undefined);
  const [explanation, setExplanation] = useState('');
  const [state, setState] = useState({ status: 'writing' });
  const terms = words.map((w) => w.term);

  useEffect(() => {
    let active = true;
    companion.get().then((m) => active && setMemory(m));
    return () => {
      active = false;
    };
  }, [companion]);

  useEffect(() => {
    if (memory && current === undefined) setCurrent(companionWord(memory, terms, learning.cards, learning.now()));
  }, [memory, current, terms, learning]);

  if (!memory || current === undefined) return <Spinner animation="border" size="sm" role="status" aria-label="Loading" />;

  const now = learning.now();
  if (!current) {
    const next = nextCompanionDate(memory, terms);
    return (
      <Zib>
        Thank you, Earth friend! I have no questions right now.
        {next && ` Come back ${inDaysText(next, now, 'en-US')}.`}
        <HelpLine id="companion.noQuestions" vars={{ date: next ? inDaysText(next, now, helpLocale) : null }} />
      </Zib>
    );
  }

  const word = words.find((w) => normalizeTerm(w.term) === normalizeTerm(current.term));

  async function explain(event) {
    event.preventDefault();
    if (wordsOf(explanation).length < MIN_EXPLANATION_WORDS) {
      setState({ status: 'short' });
      return;
    }
    setState({ status: 'checking' });
    const result = await tutor.checkExplanation({ term: word.term, definition: word.definition, explanation: explanation.trim() });
    if (result.status !== 'ok') {
      setState({ status: 'error', code: result.code });
      return;
    }
    const at = learning.now();
    const dueAt = askAgainOn(result.score, at);
    setMemory(await companion.remember(normalizeTerm(word.term), { askedAt: at.toISOString(), score: result.score, dueAt: dueAt.toISOString() }));
    setState({ ...result, status: 'rated', dueAt });
    await learning.record({
      idea: Idea.COMPANION,
      type: EventType.EXPLANATION_RATED,
      term: word.term,
      correct: result.score !== 'weak',
      meta: { score: result.score, again: current.again },
    });
  }

  function next() {
    setCurrent(companionWord(memory, terms, learning.cards, learning.now()));
    setExplanation('');
    setState({ status: 'writing' });
  }

  const score = SCORES[state.score];

  return (
    <div data-testid="companion">
      <Zib>
        {current.again ? (
          <>
            Hello again! You told me about &quot;<strong>{word.term}</strong>&quot; before. Can you explain it to me once more?
            <HelpLine id="companion.askAgain" vars={{ term: word.term }} />
          </>
        ) : (
          <>
            Hello, Earth friend! I am Zib. What does &quot;<strong>{word.term}</strong>&quot; mean? Explain it to me in
            simple English.
            <HelpLine id="companion.ask" vars={{ term: word.term }} />
          </>
        )}
      </Zib>
      <Form onSubmit={explain}>
        <Form.Control
          as="textarea"
          rows={3}
          value={explanation}
          onChange={(e) => {
            setExplanation(e.target.value);
            if (state.status === 'short') setState({ status: 'writing' });
          }}
          aria-label="Your explanation"
          disabled={state.status === 'checking' || state.status === 'rated'}
        />
        {state.status !== 'rated' && (
          <Button type="submit" className="mt-2" disabled={!explanation.trim() || state.status === 'checking'}>
            <BiLabel id="companion.explain">Explain</BiLabel>
          </Button>
        )}
      </Form>
      <details className="mt-2 small">
        <summary>
          <BiLabel id="companion.reminder">Need a reminder?</BiLabel>
        </summary>
        {word.definition}
      </details>
      <div className="mt-2">
        {state.status === 'short' && (
          <p className="text-danger mb-0" role="status">
            Tell Zib a little more: use at least {MIN_EXPLANATION_WORDS} words.
            <HelpLine id="companion.short" vars={{ n: MIN_EXPLANATION_WORDS }} />
          </p>
        )}
        {state.status === 'checking' && <Thinking>Zib is thinking…</Thinking>}
        {state.status === 'error' && <AiError code={state.code} onRetry={() => setState({ status: 'writing' })} />}
        {state.status === 'rated' && (
          <div data-testid="companion-feedback">
            <Zib>{state.reply}</Zib>
            <Badge bg={score.bg} className="mb-2">
              <BiLabel id={`companion.score.${state.score}`}>{score.label}</BiLabel>
            </Badge>
            <p className="mb-1">
              <span className="text-muted">
                <BiLabel id="companion.tip">Tip:</BiLabel>
              </span>{' '}
              {state.tip}
            </p>
            <SpanishHelp text={state.tip} />
            <Bi id="companion.again" vars={{ date: inDaysText(state.dueAt, now, helpLocale) }} className="small text-muted mt-2 mb-1">
              Zib will ask you about this word again {inDaysText(state.dueAt, now, 'en-US')}.
            </Bi>
            <Button onClick={next}>
              <BiLabel id="practice.nextWord">Next word</BiLabel>
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
