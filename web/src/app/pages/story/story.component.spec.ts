import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter, ActivatedRoute, convertToParamMap } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { it, expect, vi, afterEach } from 'vitest';
import { StoryComponent } from './story.component';
import { ReadingState } from '../../core/reading-state';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function setup(id = '42') {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      {
        provide: ActivatedRoute,
        useValue: {
          queryParamMap: of(convertToParamMap({})),
          paramMap: of(convertToParamMap({ id })),
        },
      },
    ],
  });
}

it('shows not found without Try again on 404', async () => {
  setup('42');
  const fixture = TestBed.createComponent(StoryComponent);
  fixture.detectChanges();
  const http = TestBed.inject(HttpTestingController);
  http
    .expectOne('/api/stories/42')
    .flush({ error: 'Story not found' }, { status: 404, statusText: 'Not Found' });
  await fixture.whenStable();
  fixture.detectChanges();
  expect(fixture.nativeElement.textContent).toContain('This story was not found');
  expect(fixture.nativeElement.textContent).not.toContain('Try again');
  expect(TestBed.inject(Title).getTitle()).toContain('Story not found');
  http.verify();
});

it('offers retry when loading fails with 500', async () => {
  setup('43');
  const fixture = TestBed.createComponent(StoryComponent);
  fixture.detectChanges();
  const http = TestBed.inject(HttpTestingController);
  http
    .expectOne('/api/stories/43')
    .flush({ error: 'Internal server error' }, { status: 500, statusText: 'Server Error' });
  await fixture.whenStable();
  fixture.detectChanges();
  expect(fixture.nativeElement.textContent).toContain('The news could not be loaded');
  expect(fixture.nativeElement.textContent).toContain('Try again');
  http.verify();
});

it('shows originating page in Back link and sets story browser title', async () => {
  setup('51');
  const state = TestBed.inject(ReadingState);
  state.returnTarget.set({
    path: '/world',
    query: { region: 'europe' },
    labelEn: 'World',
    labelUr: 'دنیا',
    y: 120,
  });
  const fixture = TestBed.createComponent(StoryComponent);
  fixture.detectChanges();
  const http = TestBed.inject(HttpTestingController);
  http.expectOne('/api/stories/51').flush({
    story_id: 51,
    category: 'world',
    country: 'Norland',
    world_region: 'europe',
    published_at: '2026-12-29T10:00:00Z',
    image_url: null,
    content_en: { headline: 'Night train opens', what_happened: 'Summary.' },
    content_ur: null,
    is_ai: true,
    is_update: false,
    what_changed: null,
    sources: [],
    related: [],
    earlier: [],
    read_also: [],
  });
  await fixture.whenStable();
  fixture.detectChanges();
  expect(fixture.nativeElement.querySelector('.back').textContent).toContain('← World');
  expect(TestBed.inject(Title).getTitle()).toBe('Night train opens — The Daily Brief');
  http.verify();
});

it('renders older stories without reading, country or region with no empty boxes', async () => {
  setup('82');
  const fixture = TestBed.createComponent(StoryComponent);
  fixture.detectChanges();
  const http = TestBed.inject(HttpTestingController);
  http.expectOne('/api/stories/82').flush({
    story_id: 82,
    category: 'world',
    country: null,
    world_region: null,
    published_at: '2026-12-26T10:00:00Z',
    image_url: null,
    content_en: { headline: 'Early dispatch', what_happened: 'Short summary.' },
    content_ur: { headline: 'پرانی خبر', what_happened: 'مختصر خلاصہ۔' },
    is_ai: true,
    is_update: false,
    what_changed: null,
    sources: [{ name: 'Bay News', title: 'Early dispatch', url: 'https://example.org/legacy' }],
    related: [],
    earlier: [],
    read_also: [],
  });
  await fixture.whenStable();
  fixture.detectChanges();
  const el: HTMLElement = fixture.nativeElement;
  expect(el.querySelector('.kicker')?.textContent?.trim()).toBe('world');
  expect(el.querySelector('figure')).toBeNull();
  expect(el.querySelector('.extra')).toBeNull();
  expect(el.querySelectorAll('.row:not(.titles):not(.intro)').length).toBe(0);
  http.verify();
});
