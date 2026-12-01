import { describe, expect, it } from 'vitest';
import { askAgainOn, blanksIn, companionWord, containsTerm, nextCompanionDate, pickPracticeWords } from './practice';

const NOW = new Date('2026-11-28T10:00:00');
const card = (term, { lapses = 0, reviews = 0, stability = 1 } = {}) => ({ term, lapses, reviews, fsrsShadow: { stability } });

describe('practice (#7)', () => {
  it('finds the word and its forms, but not inside other words', () => {
    expect(containsTerm('She stands up.', 'stand')).toBe(true);
    expect(containsTerm('An outstanding day.', 'stand')).toBe(false);
  });

  it('puts the words you fail most first, then the weakest, then the newest never reviewed', () => {
    const saved = ['new1', 'strong', 'weak', 'failed', 'new2'];
    const cards = [
      card('strong', { reviews: 3, stability: 30 }),
      card('weak', { reviews: 2, stability: 2 }),
      card('failed', { reviews: 4, lapses: 2, stability: 5 }),
      card('new1'),
    ];
    expect(pickPracticeWords(saved, cards)).toEqual(['failed', 'weak', 'strong', 'new1', 'new2']);
    expect(pickPracticeWords(saved, cards, 2)).toEqual(['failed', 'weak']);
  });

  it('turns every use of the words into a blank', () => {
    expect(blanksIn('No words here.', [])).toEqual([{ text: 'No words here.' }]);
    expect(blanksIn('Stand here. The garden stands still.', ['stand', 'garden'])).toEqual([
      { blank: 'stand', shown: 'Stand' },
      { text: ' here. The ' },
      { blank: 'garden', shown: 'garden' },
      { text: ' ' },
      { blank: 'stand', shown: 'stands' },
      { text: ' still.' },
    ]);
  });
});

describe('companion (#9)', () => {
  const saved = ['apple', 'river', 'stone'];

  it('asks again after 1, 7 or 30 days depending on the explanation', () => {
    expect(askAgainOn('weak', NOW).getDate()).toBe(29);
    expect(askAgainOn('good', NOW).getDate()).toBe(5);
    expect(askAgainOn('great', NOW).getMonth()).toBe(11);
  });

  it('asks first the words whose time has come, the oldest first', () => {
    const memory = {
      river: { askedAt: 'x', score: 'weak', dueAt: '2026-11-27T10:00:00.000Z' },
      apple: { askedAt: 'x', score: 'good', dueAt: '2026-11-20T10:00:00.000Z' },
    };
    expect(companionWord(memory, saved, [], NOW)).toEqual({ term: 'apple', again: true });
  });

  it('then a reviewed word never asked, then any word', () => {
    expect(companionWord({}, saved, [card('stone', { reviews: 1 })], NOW)).toEqual({ term: 'stone', again: false });
    expect(companionWord({}, saved, [], NOW)).toEqual({ term: 'apple', again: false });
  });

  it('waits when every word is scheduled for later', () => {
    const later = (dueAt) => ({ askedAt: 'x', score: 'good', dueAt });
    const memory = { apple: later('2026-12-05T10:00:00.000Z'), river: later('2026-12-01T10:00:00.000Z'), stone: later('2026-12-20T10:00:00.000Z') };
    expect(companionWord(memory, saved, [], NOW)).toBeNull();
    expect(nextCompanionDate(memory, saved).toISOString()).toBe('2026-12-01T10:00:00.000Z');
  });
});
