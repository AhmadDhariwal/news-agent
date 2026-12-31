import { sortingRequest } from '../../../src/ai/ai-request.js';

const prompt = includeText('prompts/editor.md');
const { candidates } = $('Take the next batch').all(0, $runIndex)[0].json.batch;
const { stories, categories, ai } = $input.first().json.context;
return [
  {
    json: {
      index: 0,
      purpose: 'sorting',
      request: sortingRequest(prompt, { articles: candidates, recentStories: stories, categories }),
      known: {
        articleIds: candidates.map((candidate) => candidate.id),
        storyIds: stories.map((story) => story.id),
        categories,
      },
      ai,
      ...$('Group and rank').first().json.budget,
    },
  },
];
