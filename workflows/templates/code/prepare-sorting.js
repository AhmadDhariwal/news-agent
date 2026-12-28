import { sortingRequest } from '../../../src/ai-request.js';

const prompt = includeText('prompts/editor.md');
const { candidates } = $('For each batch of articles').first().json;
const { stories, categories, ai } = $input.first().json.context;
return [{ json: {
  purpose: 'sorting',
  request: sortingRequest(prompt, { articles: candidates, recentStories: stories, categories }),
  known: { articleIds: candidates.map((candidate) => candidate.id), storyIds: stories.map((story) => story.id), categories },
  ai,
} }];
