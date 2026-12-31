import { afterEach, describe, expect, it, vi } from 'vitest';
import { openPage } from '../../testing/open-page';
import { HeadlinesComponent } from './headlines.component';

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('HeadlinesComponent', () => {
  it('groups headlines by region, renders allowed summaries, and skips unsafe URLs', async () => {
    const el = await openPage(HeadlinesComponent, {
      path: 'headlines',
      url: '/api/headlines',
      answer: {
        total: 2,
        headlines: [
          {
            id: 1,
            title: 'Harbour opens',
            source: 'BBC',
            url: 'https://bbc.example/1',
            region: 'europe',
            language: 'en',
            summary: 'Short RSS summary.',
            label: null,
          },
          {
            id: 2,
            title: 'Unsafe item',
            source: 'Bad Source',
            url: 'javascript:alert(1)',
            region: 'south-asia',
            language: 'ur',
            summary: null,
            label: 'state',
          },
        ],
      },
    });

    const sections = [...el.querySelectorAll('section.group h2')].map((h) => h.textContent?.trim());
    expect(sections).toEqual(['South Asia', 'Europe']);
    expect(el.textContent).toContain('Short RSS summary.');
    expect(el.textContent).toContain('Bad Source (state)');
    // Only the safe https URL gets an anchor element.
    const links = el.querySelectorAll('article.external a');
    expect(links.length).toBe(1);
    expect(links[0].getAttribute('href')).toBe('https://bbc.example/1');
  });

  it('shows the empty state when no headlines match', async () => {
    const el = await openPage(HeadlinesComponent, {
      path: 'headlines',
      url: '/api/headlines',
      answer: { total: 0, headlines: [] },
    });

    expect(el.textContent).toContain('None was found for this choice.');
  });
});
