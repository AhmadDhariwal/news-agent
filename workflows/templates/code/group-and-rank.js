import { chooseCandidates } from '../../../src/editor.js';

const { settings, articles, pairs } = $input.first().json.news;
const { candidates, repeats } = chooseCandidates({ articles, pairs, nowMs: Date.now(), settings });
const batches = [];
for (let i = 0; i < candidates.length; i += settings.ai_batch_size) batches.push(candidates.slice(i, i + settings.ai_batch_size));
return [{ json: { started_at: new Date().toISOString(), batches, repeats } }];
