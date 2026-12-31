import { decideEdition, karachiTime } from '../../../src/editions/schedule.js';

const { schedule } = $input.first().json;
const { is_test } = $('Start the run record').first().json;
const nowMs = Date.now();
const { due, skipped } = decideEdition({
  nowMs,
  slots: schedule.slots,
  maxLateMinutes: schedule.max_late_minutes,
  sinceMs: Date.parse(schedule.installed_at),
  editions: schedule.editions,
});

if (is_test) {
  // A test always makes an email. It uses the newest slot of today and changes no edition.
  const { date, time } = karachiTime(nowMs);
  const slot =
    [...schedule.slots]
      .sort()
      .filter((s) => s <= time)
      .at(-1) ?? schedule.slots[0];
  return [{ json: { is_due: true, date, slot, is_test, skipped: [] } }];
}
return [
  {
    json: {
      is_due: due !== null,
      date: due?.date ?? null,
      slot: due?.slot ?? null,
      is_test,
      skipped,
    },
  },
];
