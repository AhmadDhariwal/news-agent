import { TestBed } from '@angular/core/testing';
import { provideRouter, ActivatedRoute, convertToParamMap } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { afterEach, expect, it, vi } from 'vitest';
import { routes } from '../../app.routes';
import { BrowseComponent } from './browse.component';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('loads section routes on demand', () => {
  for (const path of [
    'pakistan',
    'world',
    'headlines',
    'search',
    'saved',
    'archive',
    'edition/:id',
    'category/:id',
  ])
    expect(routes.find((r) => r.path === path)?.loadComponent).toBeDefined();
});

it('places older World stories without country or region under Other', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      {
        provide: ActivatedRoute,
        useValue: {
          snapshot: { routeConfig: { path: 'world' } },
          paramMap: of(convertToParamMap({})),
          queryParamMap: of(convertToParamMap({})),
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(BrowseComponent);
  fixture.detectChanges();
  const http = TestBed.inject(HttpTestingController);
  http.expectOne('/api/stories?category=world').flush({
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
  });
  await fixture.whenStable();
  fixture.detectChanges();
  const headings = [...fixture.nativeElement.querySelectorAll('h2')].map((h) => h.textContent?.trim());
  expect(headings).toEqual(['Other']);
  http.verify();
});
