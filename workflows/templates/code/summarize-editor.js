import { countBy } from '../../../src/editions/edition-plan.js';

const first = (name) => ($(name).isExecuted ? ($(name).first()?.json ?? {}) : {});
const sum = (name, field) => {
  let total = 0;
  for (let run = 0; $(name).isExecuted && run < 40; run += 1) {
    let items = [];
    try {
      items = $(name).all(0, run);
    } catch {
      break;
    }
    if (items.length === 0) break;
    total += items[0].json[field] ?? 0;
  }
  return total;
};
const chosen = first('Choose the stories').stories ?? [];
const rounds = [
  first('Use the good texts'),
  first('Use the text or the original'),
  first('Use the other texts'),
];
const [, two, others] = rounds;
const versions = rounds.flatMap((round) => round.versions ?? []);
const { requests, failed, errors } = $input.first().json;
return [
  {
    json: {
      ...first('Group and rank').counts,
      sorted_by_ai: sum('Use the answer or a simple rule', 'sorted_by_ai'),
      sorted_by_rule: sum('Use the answer or a simple rule', 'sorted_by_rule'),
      joined: first('Save the joins').joined ?? 0,
      stories_to_write: chosen.length,
      for_this_email: chosen.filter((story) => story.is_selected).length,
      explained_by_ai: versions.filter((version) => version.is_ai).length,
      with_reading_version: versions.filter((version) => version.content_en?.reading).length,
      original_text: two.original ?? 0,
      old_news: rounds.flatMap((round) => round.weak ?? []).length,
      waiting_for_next_edition: others.waiting ?? 0,
      text_from: countBy(versions.map((version) => version.text_source)),
      refused: countBy(
        rounds
          .flatMap((round) => round.refused ?? [])
          .map(({ attempt, reason }) => `try ${attempt}: ${reason}`),
      ),
      reading: first('Read the articles').reading ?? null,
      gemini: { requests, failed, errors },
    },
  },
];
