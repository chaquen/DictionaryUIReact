import { useCallback, useEffect, useState } from 'react';
import { applyGuess, hintsShown, isFinished, isSolved, startChallenge } from '../domain/dailyChallenge';
import { EventType, Idea, dayKey } from '../domain/learningEvent';
import { useLearning } from '../context/LearningContext';
import { useRepositories } from '../context/RepositoryContext';

/**
 * Today's daily challenge (#3): `challenge` is `null` until it starts today.
 * Finishing it records a `daily_completed` event (XP, streak and the
 * "comes back ≥ 4 of 7 days" signal).
 */
export function useDailyChallenge() {
  const { dailyChallenge } = useRepositories();
  const { now, record } = useLearning();
  const today = dayKey(now());
  const [stored, setStored] = useState(undefined);

  useEffect(() => {
    let active = true;
    dailyChallenge.get().then((s) => active && setStored(s));
    return () => {
      active = false;
    };
  }, [dailyChallenge]);

  const challenge = stored?.day === today ? stored : null;

  const start = useCallback(
    async (entry) => setStored(await dailyChallenge.save(startChallenge(today, entry))),
    [dailyChallenge, today],
  );

  const guess = useCallback(
    async (text, by = 'typed') => {
      if (!challenge) return;
      const next = applyGuess(challenge, text, by);
      if (next === challenge) return;
      setStored(await dailyChallenge.save(next));
      if (isFinished(next)) {
        await record({
          idea: Idea.DAILY,
          type: EventType.DAILY_COMPLETED,
          term: next.term,
          correct: isSolved(next),
          meta: {
            attempts: next.guesses.length,
            hints: hintsShown(next).length,
            byVoice: next.guesses.filter((g) => g.by === 'voice').length,
            rank: next.rank,
          },
        });
      }
    },
    [challenge, dailyChallenge, record],
  );

  return { loading: stored === undefined, today, challenge, start, guess };
}
