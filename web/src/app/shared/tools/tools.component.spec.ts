import { TestBed } from '@angular/core/testing';
import { it, expect } from 'vitest';
import { ReadingState } from '../../core/reading-state';
it('remembers the selected reading order', () => {
  const state = TestBed.inject(ReadingState);
  state.order.set([4, 9]);
  expect(state.next(4)).toBe(9);
  expect(state.next(9)).toBeUndefined();
});
