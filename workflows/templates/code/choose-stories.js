import { chooseStoriesToWrite } from '../../../src/editions/texts.js';

const { settings, waiting, ready, headlines, last_lead } = $input.first().json.work;
const slot = $('When called by Main').first()?.json?.slot ?? null;
const stories = chooseStoriesToWrite({
  settings,
  waiting,
  ready,
  headlines,
  nowMs: Date.now(),
  slot,
  lastLead: last_lead,
});
return [{ json: { stories } }];
