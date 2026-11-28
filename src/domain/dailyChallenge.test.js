import { describe, expect, it } from 'vitest';
import {
  MAX_ATTEMPTS,
  applyGuess,
  attemptsLeft,
  candidates,
  hintsShown,
  isFinished,
  isSolved,
  letterPattern,
  maskTerm,
  shareText,
  startChallenge,
  wordOfTheDay,
} from './dailyChallenge';

const entry = (term, rank, definition = `meaning of ${term}`) => ({ term, rank, perMillion: 1, definition });
const LIST = [
  entry('the', 1),
  entry('house', 150),
  entry('stand', 300),
  entry('o', 310),
  entry('ice-cream', 320),
  entry('nodef', 330, ''),
  entry('garden', 500),
  entry('ladder', 900),
];

describe('daily challenge (#3)', () => {
  describe('candidates', () => {
    it('takes NGSL words in the user range, outside their words, with a definition and letters only', () => {
      expect(candidates(LIST, { startRank: 120, exclude: ['Garden'] }).map((w) => w.term)).toEqual(['house', 'stand']);
    });

    it('never proposes the 100 words known by default (S7)', () => {
      expect(candidates(LIST).map((w) => w.term)).toEqual(['house', 'stand', 'garden']);
    });

    it('falls back to the closest words when the range is empty', () => {
      expect(candidates(LIST, { startRank: 600 }).map((w) => w.term)).toEqual(['ladder']);
      expect(candidates(LIST, { startRank: 2000 }).map((w) => w.term)).toEqual(['house', 'stand', 'garden', 'ladder']);
    });
  });

  describe('wordOfTheDay', () => {
    const pool = candidates(LIST);

    it('is deterministic for a day', () => {
      expect(wordOfTheDay('2026-11-19', pool)).toBe(wordOfTheDay('2026-11-19', [...pool]));
    });

    it('changes across days', () => {
      const days = ['2026-11-19', '2026-11-20', '2026-11-21', '2026-11-22', '2026-11-23'];
      expect(new Set(days.map((d) => wordOfTheDay(d, pool).term)).size).toBeGreaterThan(1);
    });

    it('is null without candidates', () => {
      expect(wordOfTheDay('2026-11-19', [])).toBeNull();
    });
  });

  describe('guesses and hints', () => {
    const start = startChallenge('2026-11-19', entry('stand', 300));

    it('reveals one more hint after each miss: audio, first letter, picture', () => {
      let s = start;
      expect(hintsShown(s)).toEqual([]);
      s = applyGuess(s, 'sand');
      expect(hintsShown(s)).toEqual(['audio']);
      s = applyGuess(s, 'stay');
      expect(hintsShown(s)).toEqual(['audio', 'firstLetter']);
      s = applyGuess(s, 'star');
      expect(hintsShown(s)).toEqual(['audio', 'firstLetter', 'picture']);
      expect(attemptsLeft(s)).toBe(1);
    });

    it('solves with the right word, whatever the case or punctuation', () => {
      const s = applyGuess(applyGuess(start, 'sand'), ' Stand! ', 'voice');
      expect(isSolved(s)).toBe(true);
      expect(isFinished(s)).toBe(true);
      expect(s.guesses[1]).toEqual({ text: 'stand', correct: true, by: 'voice' });
    });

    it('ends after the last attempt and ignores later or empty guesses', () => {
      let s = start;
      for (let i = 0; i < MAX_ATTEMPTS; i += 1) s = applyGuess(s, `wrong${i}`);
      expect(isFinished(s)).toBe(true);
      expect(isSolved(s)).toBe(false);
      expect(applyGuess(s, 'stand')).toBe(s);
      expect(applyGuess(start, '  ')).toBe(start);
    });
  });

  it('shows the letters as blanks and can reveal the first one', () => {
    expect(letterPattern('stand')).toBe('_ _ _ _ _');
    expect(letterPattern('stand', { firstLetter: true })).toBe('s _ _ _ _');
  });

  it('hides the word and its forms inside a text', () => {
    expect(maskTerm('Stand up. She stands, standing tall; outstanding.', 'stand')).toBe(
      '_____ up. She _____, _____ tall; outstanding.',
    );
  });

  it('shares the result without the word', () => {
    const solved = applyGuess(applyGuess(startChallenge('2026-11-19', entry('stand', 300)), 'sand'), 'stand');
    expect(shareText(solved)).toBe('Daily word · Nov 19 · 2/4 🟥🟩');
    let failed = startChallenge('2026-11-19', entry('stand', 300));
    for (let i = 0; i < MAX_ATTEMPTS; i += 1) failed = applyGuess(failed, `no${i}`);
    expect(shareText(failed, { url: 'https://example.app/daily' })).toBe(
      'Daily word · Nov 19 · X/4 🟥🟥🟥🟥\nhttps://example.app/daily',
    );
    expect(shareText(solved)).not.toMatch(/stand/i);
  });
});
