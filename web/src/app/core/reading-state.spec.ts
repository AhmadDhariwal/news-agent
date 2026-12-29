import { describe, it, expect, afterEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { read, write, visit, ReadingState } from './reading-state';
import { Reader, stamp, urduPeriod } from './reader';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
});
describe('reader preferences', () => {
  it('uses Karachi time across midnight', () => {
    expect(stamp(new Date('2026-12-28T19:10Z'))).toBe('Tue 29 Dec, 12:10 AM');
  });
  it('uses Urdu time periods صبح, دوپہر, شام and رات correctly', () => {
    expect(urduPeriod(5)).toBe('صبح');
    expect(urduPeriod(10)).toBe('صبح');
    expect(urduPeriod(11)).toBe('صبح');
    expect(urduPeriod(12)).toBe('دوپہر');
    expect(urduPeriod(15)).toBe('دوپہر');
    expect(urduPeriod(16)).toBe('دوپہر');
    expect(urduPeriod(17)).toBe('شام');
    expect(urduPeriod(18)).toBe('شام');
    expect(urduPeriod(19)).toBe('شام');
    expect(urduPeriod(20)).toBe('رات');
    expect(urduPeriod(21)).toBe('رات');
    expect(urduPeriod(0)).toBe('رات');
    expect(urduPeriod(4)).toBe('رات');
    expect(stamp(new Date('2026-12-29T10:00:00+05:00'), true)).toContain('صبح 10:00');
    expect(stamp(new Date('2026-12-29T15:00:00+05:00'), true)).toContain('دوپہر 3:00');
    expect(stamp(new Date('2026-12-29T18:00:00+05:00'), true)).toContain('شام 6:00');
    expect(stamp(new Date('2026-12-29T21:00:00+05:00'), true)).toContain('رات 9:00');
    expect(stamp(new Date('2026-12-28T19:10:00Z'), true)).toContain('رات 12:10');
  });
  it('retains a visit boundary across refreshes', () => {
    expect(visit(2000000)).toBe(0);
    expect(visit(3900000)).toBe(2000000);
    expect(visit(3900010)).toBe(2000000);
    expect(visit(5700010)).toBe(3900010);
  });
  it('does not lose the current session when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw Error('full');
    });
    expect(read('key', 7)).toBe(7);
    expect(write('key', 7)).toBe(false);
    const state = new ReadingState();
    state.save(8);
    expect(state.saved()).toEqual([8]);
    expect(state.memory()).toBe(false);
  });
  it('uses a valid saved language and prints both', () => {
    localStorage.setItem('language', 'ur');
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const reader = TestBed.inject(Reader);
    expect(reader.mode()).toBe('ur');
    reader.printing.set(true);
    expect(reader.mode()).toBe('both');
  });
});
