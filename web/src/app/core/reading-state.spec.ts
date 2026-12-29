import { describe, it, expect, afterEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { read, write, visit, ReadingState } from './reading-state';
import { Reader, stamp } from './reader';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
});
describe('reader preferences', () => {
  it('uses Karachi time across midnight', () => {
    expect(stamp(new Date('2026-12-28T19:10Z'))).toBe('Tue 29 Dec, 12:10 AM');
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
