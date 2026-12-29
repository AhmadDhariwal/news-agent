import { chooseStoriesToWrite } from '../../../src/editor.js';

const { settings, waiting, ready } = $input.first().json.work;
const slot = $('When called by Main').first()?.json?.slot ?? null;
const chosen = chooseStoriesToWrite({ settings, waiting, ready, nowMs: Date.now(), slot });
const batches = [];
for (let i = 0; i < chosen.length; i += settings.ai_writing_batch_size) batches.push(chosen.slice(i, i + settings.ai_writing_batch_size));
return [{ json: { batches } }];
