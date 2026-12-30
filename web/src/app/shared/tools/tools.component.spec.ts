import { TestBed } from '@angular/core/testing';
import { it, expect } from 'vitest';
import { Reading } from '../../core/reading';
it('remembers the selected reading order', () => {
  const reading = TestBed.inject(Reading);
  reading.order.set([4, 9]);
  expect(reading.next(4)).toBe(9);
  expect(reading.next(9)).toBeUndefined();
});
