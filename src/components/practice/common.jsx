import Alert from 'react-bootstrap/Alert';
import Button from 'react-bootstrap/Button';
import Spinner from 'react-bootstrap/Spinner';
import { blanksIn } from '../../domain/practice';
import { BiLabel, HelpLine } from '../../i18n/Help';

/** Messages for AI tutor errors, with their help keys. */
const AI_ERRORS = {
  timeout: { text: 'The AI took too long to answer. Try again.', help: 'practice.error.timeout' },
  unavailable: { text: 'The on-device AI is not available right now.', help: 'practice.error.unavailable' },
};
const GENERIC_AI_ERROR = { text: 'The AI could not answer this time. Try again.', help: 'practice.error.generic' };

export function AiError({ code, onRetry }) {
  const error = AI_ERRORS[code] ?? GENERIC_AI_ERROR;
  return (
    <Alert variant="warning" className="mb-0">
      {error.text}
      <HelpLine id={error.help} />
      {onRetry && (
        <Button variant="outline-secondary" size="sm" className="mt-2" onClick={onRetry}>
          <BiLabel id="practice.retry">Try again</BiLabel>
        </Button>
      )}
    </Alert>
  );
}

/** "Thinking…" while the on-device AI answers (it can take several seconds). */
export function Thinking({ children }) {
  return (
    <div className="text-muted mb-0" role="status">
      <Spinner size="sm" animation="grow" className="me-2" aria-hidden="true" />
      {children}
    </div>
  );
}

/** A text with the given words highlighted. */
export function Highlighted({ text, terms }) {
  return blanksIn(text, terms).map((part, i) =>
    'blank' in part ? (
      <mark key={i} className="px-0 rounded-1">
        {part.shown}
      </mark>
    ) : (
      <span key={i}>{part.text}</span>
    ),
  );
}

/** Shuffled copy (Fisher–Yates). */
export function shuffled(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
