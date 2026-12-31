import { afterEach, expect, it, vi } from 'vitest';
import { openPage } from '../../testing/open-page';
import { SectionComponent } from './section.component';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('places older World stories without country or region under Other', async () => {
  const answer = {
    total: 1,
    countries: ['Norland'],
    stories: [
      {
        story_id: 82,
        category: 'world',
        country: null,
        world_region: null,
        published_at: '2026-12-26T10:00:00Z',
        image_url: null,
        content_en: { headline: 'Early dispatch', what_happened: 'Summary.' },
        content_ur: null,
        is_ai: true,
        is_update: false,
        sources: [],
      },
    ],
  };
  const el = await openPage(SectionComponent, {
    path: 'world',
    url: '/api/stories?category=world',
    answer,
  });
  const headings = [...el.querySelectorAll('h2')].map((h) => h.textContent?.trim());
  expect(headings).toEqual(['Other']);
});
