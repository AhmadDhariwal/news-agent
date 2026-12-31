// Times and dates, always in Karachi time.
import { Story } from '@core/models/story.model';

export function urduPeriod(hour: number) {
  if (hour >= 5 && hour < 12) return 'صبح';
  if (hour >= 12 && hour < 17) return 'دوپہر';
  if (hour >= 17 && hour < 20) return 'شام';
  return 'رات';
}

const timeZone = 'Asia/Karachi';

function clock(date: Date, ur: boolean) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0') % 24;
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
  const h12 = hour % 12 || 12;
  return ur
    ? `${urduPeriod(hour)} ${h12}:${minute}`
    : `${h12}:${minute} ${hour < 12 ? 'AM' : 'PM'}`;
}

export function stamp(date: Date, ur = false, full = false) {
  const day = date
    .toLocaleDateString(ur ? 'ur-PK' : 'en-GB', {
      timeZone,
      weekday: full ? undefined : 'short',
      day: 'numeric',
      month: full ? 'long' : 'short',
      year: full ? 'numeric' : undefined,
    })
    .replace(',', '');
  return `${day}${ur ? '،' : ','} ${clock(date, ur)}`;
}

/** Short time for lists: only the hour today, "Yesterday" before that, then the date. */
export function when(date: Date, ur = false, now = new Date()) {
  const day = (d: Date) => d.toLocaleDateString('en-CA', { timeZone });
  if (day(date) === day(now)) return clock(date, ur);
  if (day(date) === day(new Date(+now - 86400000)))
    return (ur ? 'گزشتہ روز، ' : 'Yesterday, ') + clock(date, ur);
  return stamp(date, ur);
}

/** The time of a story: "36 minutes ago" (or "36 min ago" when short), "2 hours ago", then the day. */
export function ago(date: Date, ur = false, now = new Date(), short = false) {
  const minutes = Math.round((+now - +date) / 60000);
  if (minutes < 0 || minutes >= 24 * 60) return when(date, ur, now);
  const hours = Math.floor(minutes / 60);
  const count = hours || Math.max(1, minutes);
  if (ur) return count + (hours ? (hours === 1 ? ' گھنٹہ پہلے' : ' گھنٹے پہلے') : ' منٹ پہلے');
  if (short) return `${count} ${hours ? 'hr' : 'min'} ago`;
  return `${count} ${hours ? 'hour' : 'minute'}${count === 1 ? '' : 's'} ago`;
}

/** The day in full: "Wednesday, 30 December 2026". */
export function longDay(date: Date, ur = false) {
  const locale = ur ? 'ur-PK' : 'en-GB';
  const weekday = date.toLocaleDateString(locale, { timeZone, weekday: 'long' });
  const day = date.toLocaleDateString(locale, {
    timeZone,
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  return weekday + (ur ? '، ' : ', ') + day.replace(/[،,]/g, '');
}

/** The name of an edition: "3:00 PM edition" today, with the day before that. */
export function editionName(edition: { date: string; slot: string }, ur = false, now = new Date()) {
  const today = now.toLocaleDateString('en-CA', { timeZone });
  if (edition.date !== today) return editionStamp(edition.date, edition.slot, ur);
  const time = formatSlotTime(edition.slot, ur);
  return ur ? `${time} کا شمارہ` : `${time} edition`;
}

export function editionStamp(date: string, slot: string, ur = false, full = false) {
  return stamp(new Date(date + 'T' + slot + ':00+05:00'), ur, full);
}

export function time(item: Story, full = false, ur = false) {
  return stamp(new Date(item.published_at), ur, full);
}

/** The hour of an edition: "15:00" becomes "3:00 PM". */
export function formatSlotTime(slot: string, ur = false) {
  const [hStr = '0', mStr = '00'] = slot.split(':');
  const hour = Number(hStr) % 24;
  const h12 = hour % 12 || 12;
  const mm = mStr.padStart(2, '0');
  if (ur) return `${urduPeriod(hour)} ${h12}:${mm}`;
  return `${h12}:${mm} ${hour < 12 ? 'AM' : 'PM'}`;
}
