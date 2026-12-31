// Decides which edition is due. Pakistan is UTC+5 all year and has no clock changes.

const KARACHI_OFFSET_MS = 5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export function karachiTime(ms) {
  const iso = new Date(ms + KARACHI_OFFSET_MS).toISOString();
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) };
}

export function editionTimeMs({ date, slot }) {
  return Date.parse(`${date}T${slot}:00Z`) - KARACHI_OFFSET_MS;
}

// Only the newest slot that has already started can be sent, and only while it is under
// maxLateMinutes; older unhandled slots are skipped. `slots` are Karachi times like "10:00",
// `sinceMs` ignores earlier slots (first installation), and `editions` covers the last two days.
export function decideEdition({ nowMs, slots, maxLateMinutes, sinceMs, editions }) {
  const handled = new Set(
    editions.filter((e) => e.status !== 'pending').map((e) => `${e.date} ${e.slot}`),
  );
  const started = [nowMs - DAY_MS, nowMs]
    .flatMap((ms) => slots.map((slot) => ({ date: karachiTime(ms).date, slot })))
    .filter((e) => editionTimeMs(e) <= nowMs && editionTimeMs(e) >= sinceMs)
    .sort((a, b) => editionTimeMs(a) - editionTimeMs(b));

  const newest = started.at(-1);
  const open = started.filter((e) => !handled.has(`${e.date} ${e.slot}`));

  let lateMinutes = 0;
  if (newest) lateMinutes = Math.floor((nowMs - editionTimeMs(newest)) / 60000);

  const isDue = newest !== undefined && open.includes(newest) && lateMinutes < maxLateMinutes;
  let due = null;
  if (isDue) due = { ...newest, lateMinutes };

  return {
    due,
    skipped: open.filter((e) => !(isDue && e === newest)),
  };
}
