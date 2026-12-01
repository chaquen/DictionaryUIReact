import { Suspense, lazy } from 'react';
import Container from 'react-bootstrap/Container';
import Spinner from 'react-bootstrap/Spinner';
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { useLearning } from './context/LearningContext';
import { useSavedWords } from './hooks/useSavedWords';
import IdeaDisabled from './components/common/IdeaDisabled';
import DailyPage from './components/daily/DailyPage';
import HomePage from './components/home/HomePage';
import PracticePage from './components/practice/PracticePage';
import LabPage from './components/lab/LabPage';
import LearnPage from './components/learn/LearnPage';
import AppNav from './components/layout/AppNav';
import ReviewPage from './components/review/ReviewPage';
import SavedWordsGrid from './components/SavedWordsGrid';
import WordSearch from './components/WordSearch';

/** The escape room (and three.js) loads only when it is opened. */
const EscapePage = lazy(() => import('./components/escape/EscapePage'));

export default function App() {
  const savedWords = useSavedWords();
  const learning = useLearning();
  const navigate = useNavigate();
  const reviewEnabled = learning.isEnabled('review');
  const learnEnabled = learning.isEnabled('learn');
  const dailyEnabled = learning.isEnabled('daily');
  const escapeEnabled = learning.isEnabled('escape');
  const practiceEnabled = learning.isEnabled('exercises') || learning.isEnabled('companion');
  const dueCount = reviewEnabled ? learning.dueCardsNow(savedWords.words.map((w) => w.word)).length : 0;

  return (
    <>
      <AppNav
        dueCount={dueCount}
        wordCount={savedWords.words.length}
        reviewEnabled={reviewEnabled}
        learnEnabled={learnEnabled}
        dailyEnabled={dailyEnabled}
        practiceEnabled={practiceEnabled}
        escapeEnabled={escapeEnabled}
      />

      <Container as="main" className="pb-5">
        <Routes>
          <Route path="/" element={<HomePage savedWords={savedWords} />} />
          <Route
            path="/learn"
            element={
              learnEnabled ? <LearnPage savedWords={savedWords} /> : <IdeaDisabled title="Essential vocabulary path" />
            }
          />
          <Route
            path="/review"
            element={
              reviewEnabled ? <ReviewPage savedWords={savedWords} /> : <IdeaDisabled title="Spaced repetition" />
            }
          />
          <Route
            path="/daily"
            element={dailyEnabled ? <DailyPage savedWords={savedWords} /> : <IdeaDisabled title="Daily word" />}
          />
          <Route
            path="/practice"
            element={practiceEnabled ? <PracticePage savedWords={savedWords} /> : <IdeaDisabled title="AI exercises" />}
          />
          <Route
            path="/escape"
            element={escapeEnabled ? (
                <Suspense fallback={<Spinner animation="border" role="status" aria-label="Loading" />}>
                  <EscapePage savedWords={savedWords} />
                </Suspense>
              ) : <IdeaDisabled title="Escape room" />}
          />
          <Route
            path="/words"
            element={<SavedWordsGrid savedWords={savedWords} onGoToSearch={() => navigate('/search')} />}
          />
          <Route path="/search" element={<WordSearch savedWords={savedWords} />} />
          <Route path="/lab" element={<LabPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Container>
    </>
  );
}
