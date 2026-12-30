import { describe, expect, it } from 'vitest';
import { balance, balanced, tallStories } from './balance';

/** Repeatable heights, from a one-line story to a long one with a picture. */
function heights(count: number, seed: number) {
  return Array.from({ length: count }, () => {
    seed = (seed * 16807) % 2147483647;
    return 90 + (seed % 330);
  });
}

describe('columns', () => {
  it('never leaves a column shorter than the longest one by more than one story', () => {
    for (const columns of [2, 3])
      for (let count = columns; count <= 11; count++)
        for (let seed = 1; seed <= 40; seed++) {
          const list = heights(count, seed * 7919 + count);
          const place = balance(list, columns);
          expect(place.length).toBe(count);
          expect(new Set(place).size).toBe(columns);
          expect(balanced(list, place, columns), `${count} in ${columns}: ${list}`).toBe(true);
        }
  });
  it('starts with the first stories side by side and stays readable from top to bottom', () => {
    expect(balance([100, 100, 100, 100, 100, 100], 3)).toEqual([0, 1, 2, 0, 1, 2]);
    expect(balance([300, 100, 100, 100], 2)).toEqual([0, 1, 1, 1]);
  });
  it('notices a column that became too short', () => {
    expect(balanced([100, 100, 100, 100], [0, 0, 0, 1], 2)).toBe(false);
  });
  it('gives the single stories of an uneven list the tall form', () => {
    expect(tallStories(4, 3)).toBe(2);
    expect(tallStories(9, 3)).toBe(0);
    expect(tallStories(9, 2)).toBe(1);
    expect(tallStories(3, 3)).toBe(3);
    expect(tallStories(4, 1)).toBe(0);
  });
});
