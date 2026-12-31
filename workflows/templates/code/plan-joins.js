import { planJoins } from '../../../src/editions/editor.js';

const { stories } = $('Load the stories to join').first().json.work;
const { ok, result } = $input.first().json;
return [{ json: { plan: planJoins(ok ? result : [], stories) } }];
