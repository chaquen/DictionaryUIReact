import { useMemo, useState } from 'react';
import Alert from 'react-bootstrap/Alert';
import Button from 'react-bootstrap/Button';
import Card from 'react-bootstrap/Card';
import Nav from 'react-bootstrap/Nav';
import ProgressBar from 'react-bootstrap/ProgressBar';
import Spinner from 'react-bootstrap/Spinner';
import { Link } from 'react-router-dom';
import { MIN_WORDS, pickPracticeWords } from '../../domain/practice';
import { firstDefinition, normalizeTerm } from '../../domain/word';
import { useLearning } from '../../context/LearningContext';
import { useAiTutor } from '../../hooks/useAiTutor';
import { Bi, BiLabel, HelpLine } from '../../i18n/Help';
import CompanionPanel from '../companion/CompanionPanel';
import FillInExercise from './FillInExercise';
import SentenceExercise from './SentenceExercise';
import StoryExercise from './StoryExercise';

const TABS = [
  { id: 'fillIn', idea: 'exercises', label: 'Fill in the blank' },
  { id: 'sentence', idea: 'exercises', label: 'Write a sentence' },
  { id: 'story', idea: 'exercises', label: 'Mini story' },
  { id: 'companion', idea: 'companion', label: 'Explain to Zib' },
];

/** The on-device AI is needed (P2, P16): explain why when it is missing and offer the download when possible. */
function AiGate({ ai, children }) {
  if (ai.status === 'checking') return <Spinner animation="border" role="status" aria-label="Checking the on-device AI" />;
  if (ai.status === 'unavailable') {
    return (
      <Alert variant="secondary">
        Practice needs the AI built into Chrome (Gemini Nano), and it is not available in this browser. The rest of the
        app works as usual.
        <HelpLine id="practice.unavailable" />
      </Alert>
    );
  }
  if (ai.status === 'downloadable' || ai.status === 'downloading') {
    return (
      <Card className="shadow-sm">
        <Card.Body>
          <Bi id="practice.download.info" className="mb-2">
            Practice uses an AI model that runs on your device: nothing you write leaves your computer. Chrome downloads
            it once.
          </Bi>
          {ai.status === 'downloading' ? (
            <ProgressBar
              animated
              now={Math.round((ai.progress ?? 0) * 100)}
              label={`${Math.round((ai.progress ?? 0) * 100)} %`}
              aria-label="Downloading the AI model"
            />
          ) : (
            <Button onClick={ai.prepare}>
              <BiLabel id="practice.download">Download the AI model</BiLabel>
            </Button>
          )}
        </Card.Body>
      </Card>
    );
  }
  return children;
}

/** Practice with your own words (#7, US-006) and the companion (#9, US-007), with the on-device AI. */
export default function PracticePage({ savedWords }) {
  const learning = useLearning();
  const ai = useAiTutor();
  const tabs = TABS.filter((t) => learning.isEnabled(t.idea));
  const [tab, setTab] = useState(tabs[0]?.id);
  const active = tabs.find((t) => t.id === tab) ?? tabs[0];

  // Words with a definition, the ones the user fails most first (P16).
  const words = useMemo(() => {
    const byTerm = new Map(savedWords.words.map((w) => [normalizeTerm(w.word), w]));
    return pickPracticeWords(
      savedWords.words.map((w) => w.word),
      learning.cards,
    )
      .map((term) => byTerm.get(normalizeTerm(term)))
      .filter((w) => firstDefinition(w))
      .map((w) => ({ term: w.word, definition: firstDefinition(w), audioUrl: w.audioUrl ?? null }));
  }, [savedWords.words, learning.cards]);

  return (
    <section aria-label="Practice">
      <Bi id="practice.title" as="h1" className="h3 mb-0" helpClassName="mb-3">
        Practice
      </Bi>
      {savedWords.loading ? (
        <Spinner animation="border" role="status" aria-label="Loading your words" />
      ) : words.length < MIN_WORDS ? (
        <Alert variant="info">
          Save at least {MIN_WORDS} words to practise with them. <Link to="/learn">Learn new words</Link>.
          <HelpLine id="practice.needWords" vars={{ n: MIN_WORDS }} />
        </Alert>
      ) : (
        <AiGate ai={ai}>
          <Nav variant="pills" className="mb-3 flex-wrap" activeKey={active.id} onSelect={(key) => setTab(key)}>
            {tabs.map((t) => (
              <Nav.Item key={t.id}>
                <Nav.Link eventKey={t.id} as="button" type="button">
                  <BiLabel id={`practice.tab.${t.id}`}>{t.label}</BiLabel>
                </Nav.Link>
              </Nav.Item>
            ))}
          </Nav>
          <Card className="shadow-sm">
            <Card.Body>
              {active.id === 'fillIn' && <FillInExercise words={words} tutor={ai.tutor} />}
              {active.id === 'sentence' && <SentenceExercise words={words} tutor={ai.tutor} />}
              {active.id === 'story' && <StoryExercise words={words} tutor={ai.tutor} />}
              {active.id === 'companion' && <CompanionPanel words={words} tutor={ai.tutor} />}
            </Card.Body>
          </Card>
        </AiGate>
      )}
    </section>
  );
}
