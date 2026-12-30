// Times and dates, always in Karachi time.
import { Story } from './models';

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

/** The shortest time, for Quick view: "25 min ago", "3 h ago", then the date. */
export function ago(date: Date, ur = false, now = new Date()) {
  const minutes = Math.round((+now - +date) / 60000);
  if (minutes < 0) return when(date, ur, now);
  if (minutes < 60) {
    const some = Math.max(1, minutes);
    return ur ? `${some} منٹ پہلے` : `${some} min ago`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return ur ? `${hours} گھنٹے پہلے` : `${hours} h ago`;
  // The date without the hour, which comes after the last comma.
  return stamp(date, ur)
    .split(/(?=[,،])/)
    .slice(0, -1)
    .join('');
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
