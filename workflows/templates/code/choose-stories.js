import { chooseStoriesToWrite } from '../../../src/editions/editor.js';

const { settings, waiting, ready, headlines } = $input.first().json.work;
const slot = $('When called by Main').first()?.json?.slot ?? null;
const stories = chooseStoriesToWrite({
  settings,
  waiting,
  ready,
  headlines,
  nowMs: Date.now(),
  slot,
});
return [{ json: { stories } }];
