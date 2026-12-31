import { describe, it, expect, afterEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { read, write, visit, ReadingService } from './reading.service';
import { SettingsService } from './settings.service';
import { ago, stamp, urduPeriod, when } from '@core/utils/format.util';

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
  it('shortens times in lists by Karachi day', () => {
    const now = new Date('2026-12-30T05:00:00Z'); // 10:00 AM in Karachi
    expect(when(new Date('2026-12-29T19:30:00Z'), false, now)).toBe('12:30 AM');
    expect(when(new Date('2026-12-29T18:30:00Z'), false, now)).toBe('Yesterday, 11:30 PM');
    expect(when(new Date('2026-12-28T05:00:00Z'), false, now)).toBe('Mon 28 Dec, 10:00 AM');
    expect(when(new Date('2026-12-29T18:30:00Z'), true, now)).toBe('گزشتہ روز، رات 11:30');
    expect(ago(new Date('2026-12-30T04:35:00Z'), false, now)).toBe('25 minutes ago');
    expect(ago(new Date('2026-12-30T04:30:00Z'), false, now, true)).toBe('30 min ago');
    expect(ago(new Date('2026-12-30T03:00:00Z'), false, now, true)).toBe('2 hr ago');
    expect(ago(new Date('2026-12-29T05:31:00Z'), false, now)).toBe('23 hours ago');
    expect(ago(new Date('2026-12-30T04:00:00Z'), true, now)).toBe('1 گھنٹہ پہلے');
    expect(ago(new Date('2026-12-28T05:00:00Z'), false, now)).toBe('Mon 28 Dec, 10:00 AM');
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
    const reading = new ReadingService();
    expect(reading.save(8)).toBe(true);
    expect(reading.saved()).toEqual([8]);
    expect(reading.memory()).toBe(false);
  });
  it('uses a valid saved language and prints both', () => {
    localStorage.setItem('language', 'ur');
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const settings = TestBed.inject(SettingsService);
    expect(settings.mode()).toBe('ur');
    settings.printing.set(true);
    expect(settings.mode()).toBe('both');
  });
});
