import { checkCards } from '../../../src/matching/cards.js';

// A failed load stops here, so the run shows the error.
const input = $input.first().json;
if (input.error) {
  const detail =
    typeof input.error === 'string'
      ? input.error
      : (input.error.description ?? input.error.message ?? JSON.stringify(input.error));
  throw new Error(`Loading the cards failed: ${detail}`);
}
const { stories, headlines } = input.cards;
const checks = checkCards(stories, headlines);
return [{ json: { checks } }];
