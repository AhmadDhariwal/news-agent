// Decides which edition is due. Pakistan is UTC+5 all year and has no clock changes.

const KARACHI_OFFSET_MS = 5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * @typedef {{ date: string, slot: string }} Edition
 */

/** @param {number} ms @returns {{ date: string, time: string }} */
export function karachiTime(ms) {
  const iso = new Date(ms + KARACHI_OFFSET_MS).toISOString();
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) };
}

/** @param {Edition} edition */
export function editionTimeMs({ date, slot }) {
  return Date.parse(`${date}T${slot}:00Z`) - KARACHI_OFFSET_MS;
}

/**
 * Only the newest slot that has already started can be sent, and only while it
 * is under the lateness limit. Every older slot nobody handled is skipped.
 * @param {object} input
 * @param {number} input.nowMs
 * @param {string[]} input.slots Karachi times such as "10:00".
 * @param {number} input.maxLateMinutes
 * @param {number} input.sinceMs Slots before this time are ignored (first installation).
 * @param {Array<Edition & { status: string }>} input.editions Known editions of the last two days.
 * @returns {{ due: (Edition & { lateMinutes: number }) | null, skipped: Edition[] }}
 */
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
  const lateMinutes = newest ? Math.floor((nowMs - editionTimeMs(newest)) / 60000) : 0;
  const isDue = newest !== undefined && open.includes(newest) && lateMinutes < maxLateMinutes;

  return {
    due: isDue ? { ...newest, lateMinutes } : null,
    skipped: open.filter((e) => !(isDue && e === newest)),
  };
}
