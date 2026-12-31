import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { openPage } from '../../testing/open-page';
import { SearchComponent } from './search.component';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('SearchComponent', () => {
  it('renders matching stories and shows empty message when nothing matches', async () => {
    const el = await openPage(SearchComponent, {
      path: 'search',
      url: '/api/stories',
      answer: { total: 0, new_total: 0, stories: [] },
    });

    expect(el.textContent).toContain('Nothing was found for this choice.');
    expect(el.querySelector('input[type="search"]')).not.toBeNull();
  });

  it('debounces typing into the search input and clears filters on button click', async () => {
    const el = await openPage(SearchComponent, {
      path: 'search',
      url: '/api/stories',
      answer: {
        total: 1,
        new_total: 0,
        stories: [
          {
            story_id: 5,
            category: 'world',
            world_region: 'europe',
            country: 'France',
            published_at: '2026-12-29T10:00:00Z',
            image_url: null,
            content_en: { headline: 'Rail deal signed', what_happened: 'Trains resume.' },
            content_ur: null,
            is_ai: true,
            is_update: false,
            sources: [],
          },
        ],
      },
    });
    expect(el.textContent).toContain('Rail deal signed');

    vi.useFakeTimers();

    const nav = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const input = el.querySelector<HTMLInputElement>('input[type="search"]')!;
    input.value = '  rail  ';
    input.dispatchEvent(new Event('input'));
    expect(nav).not.toHaveBeenCalled();

    vi.advanceTimersByTime(260);
    expect(nav).toHaveBeenCalledWith([], {
      queryParams: { page: null, q: 'rail' },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });

    el.querySelector<HTMLButtonElement>('.filters button.pill')!.click();
    expect(nav).toHaveBeenLastCalledWith([], { queryParams: { lang: 'both' } });
  });
});
