import { describe, expect, it } from 'vitest';
import {
  ago,
  editionName,
  editionStamp,
  formatSlotTime,
  longDay,
  stamp,
  time,
  urduPeriod,
  when,
} from './format.util';
import { Story } from '@core/models/story.model';

describe('format', () => {
  it('maps hours to Urdu periods of the day', () => {
    expect(urduPeriod(6)).toBe('صبح');
    expect(urduPeriod(14)).toBe('دوپہر');
    expect(urduPeriod(18)).toBe('شام');
    expect(urduPeriod(23)).toBe('رات');
  });

  it('formats slot times in English and Urdu', () => {
    expect(formatSlotTime('10:00', false)).toBe('10:00 AM');
    expect(formatSlotTime('15:00', false)).toBe('3:00 PM');
    expect(formatSlotTime('00:05', false)).toBe('12:05 AM');
    expect(formatSlotTime('21:00', true)).toBe('رات 9:00');
  });

  it('formats edition names for today vs earlier days', () => {
    const now = new Date('2026-12-30T08:00:00Z'); // 1:00 PM Karachi
    expect(editionName({ date: '2026-12-30', slot: '15:00' }, false, now)).toBe('3:00 PM edition');
    expect(editionName({ date: '2026-12-30', slot: '15:00' }, true, now)).toBe(
      'دوپہر 3:00 کا شمارہ',
    );
    expect(editionName({ date: '2026-12-29', slot: '21:00' }, false, now)).toBe(
      editionStamp('2026-12-29', '21:00', false),
    );
  });

  it('formats full dates, story times, relative minutes and older dates', () => {
    const d = new Date('2026-12-30T05:00:00Z'); // Wed 30 Dec 2026, 10:00 AM Karachi
    expect(longDay(d, false)).toContain('Wednesday');
    expect(longDay(d, false)).toContain('2026');
    expect(longDay(d, true)).toContain('2026');
    expect(stamp(d, false, true)).toContain('December 2026, 10:00 AM');

    const story = { published_at: d.toISOString() } as Story;
    expect(time(story, false, false)).toBe(stamp(d, false, false));

    expect(ago(new Date('2026-12-30T04:59:00Z'), false, d)).toBe('1 minute ago');
    expect(ago(new Date('2026-12-30T04:59:00Z'), true, d)).toBe('1 منٹ پہلے');
    expect(ago(new Date('2026-12-30T02:00:00Z'), true, d)).toBe('3 گھنٹے پہلے');
    // Future timestamps fall back to when()
    expect(ago(new Date('2026-12-30T06:00:00Z'), false, d)).toBe(
      when(new Date('2026-12-30T06:00:00Z'), false, d),
    );
  });
});
