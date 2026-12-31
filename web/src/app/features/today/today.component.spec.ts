import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';

import { it, expect, vi, afterEach } from 'vitest';
import { ReadingService } from '@core/services/reading.service';
import { TodayComponent } from './today.component';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
});

const now = Date.now();
const make = (id: number, category = 'pakistan', hours = 1) => ({
  story_id: id,
  category,
  world_region: null,
  country: 'Pakistan',
  published_at: new Date(now - hours * 3600000).toISOString(),
  created_at: new Date(now - hours * 3600000).toISOString(),
  image_url: null,
  content_en: { headline: `Story ${id}`, what_happened: 'Summary.' },
  content_ur: null,
  is_ai: true,
  is_update: false,
  sources: [],
});
const edition = { id: 6, date: '2026-12-29', slot: '21:00' };

/** Opens Today with these stories. The width decides the number of columns. */
async function open(answer: object, { width = 1440, url = '/' } = {}) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: Number(/min-width: (\d+)px/.exec(query)?.[1] ?? Infinity) <= width,
  }));
  TestBed.configureTestingModule({
    providers: [
      provideRouter([{ path: '', component: TodayComponent }]),
      provideHttpClient(),
      provideHttpClientTesting(),
    ],
  });
  const harness = await RouterTestingHarness.create(url);
  const http = TestBed.inject(HttpTestingController);
  http.expectOne('/api/home').flush(answer);
  await harness.fixture.whenStable();
  harness.detectChanges();
  http.verify();
  return { el: harness.routeNativeElement!, harness };
}

it('handles an empty edition', async () => {
  const { el } = await open({ stories: [], editions: [edition], edition });
  expect(el.textContent).toContain('No stories in this edition');
  expect(TestBed.inject(Title).getTitle()).toBe('Today — The Daily Brief');
});

it('shows a normal email completely, also on a phone', async () => {
  const stories = Array.from({ length: 30 }, (_, i) =>
    make(i + 1, ['pakistan', 'world', 'business', 'technology', 'sport'][i % 5]),
  );
  const { el } = await open({ editions: [edition], edition, stories }, { width: 360 });
  expect(el.querySelectorAll('[data-story]').length).toBe(30);
  expect(el.querySelector('.more')).toBeNull();
});

it('shows a story and an event only once', async () => {
  const twice = [make(1), make(2), { ...make(3), event_id: 7 }, { ...make(4), event_id: 7 }];
  const { el } = await open({ editions: [edition], edition, stories: [...twice, make(2)] });
  const ids = [...el.querySelectorAll('[data-story]')].map((a) => a.getAttribute('data-story'));
  expect(ids.sort()).toEqual(['1', '2', '3']);
});

it('puts stories after the last email in their own part', async () => {
  const later = { ...make(9), since_email: true };
  const { el } = await open({ editions: [edition], edition, stories: [make(1), later] });
  expect(el.querySelector('.since h2')!.textContent).toBe('Since the last email');
  expect(el.querySelector('.since [data-story="9"]')).not.toBeNull();
  expect(el.querySelectorAll('[data-story]').length).toBe(2);
});

it('limits every section and links to the rest', async () => {
  const ids = (from: number, count: number) => Array.from({ length: count }, (_, i) => from + i);
  const { el } = await open({
    editions: [],
    edition: null,
    totals: { pakistan: 19, business: 6, sport: 1 },
    stories: [
      make(1),
      ...ids(10, 14).map((id) => make(id)),
      ...ids(30, 6).map((id) => make(id, 'business')),
      make(40, 'sport'),
    ],
  });
  expect(el.querySelectorAll('#Pakistan .card').length).toBe(10);
  expect(el.querySelectorAll('#Business .card').length).toBe(4);
  expect(el.querySelectorAll('#Sport .card').length).toBe(1);
  expect(el.querySelector('#Technology')).toBeNull();
  const link = el.querySelector<HTMLAnchorElement>('#Pakistan brief-section-header a')!;
  expect(link.textContent).toBe('All 19 Pakistan stories');
  expect(link.getAttribute('href')).toContain('/pakistan');
});

it('hides the edition list when no email was sent', async () => {
  const { el } = await open({ editions: [], edition: null, stories: [make(1)] });
  expect(el.querySelector('select')).toBeNull();
  expect(el.querySelector('.edition')!.textContent).toContain('Latest saved news');
});

it('counts new stories, says since when and marks only a minority', async () => {
  localStorage.setItem('brief:last', String(now - 5 * 3600000));
  const few = [make(1, 'pakistan', 1), ...[2, 3, 4].map((id) => make(id, 'pakistan', 9))];
  const { el } = await open({ editions: [], edition: null, stories: few });
  const button = el.querySelector('button.news')!;
  expect(button.textContent!.replace(/\s+/g, ' ')).toMatch(/1 new since .*\d+:\d\d [AP]M/);
  expect(el.querySelectorAll('.new').length).toBe(1);
});

it('does not mark each story when most are new, and shows only new ones on request', async () => {
  localStorage.setItem('brief:last', String(now - 5 * 3600000));
  const most = [...[1, 2, 3].map((id) => make(id)), make(4, 'pakistan', 9)];
  const { el, harness } = await open(
    { editions: [], edition: null, stories: most },
    { url: '/?show=new' },
  );
  expect(el.querySelectorAll('.new').length).toBe(0);
  expect(el.querySelectorAll('[data-story]').length).toBe(3);
  const button = el.querySelector<HTMLButtonElement>('button.news')!;
  // The number of all stories, not the number of new ones.
  expect(button.textContent!.trim()).toBe('Show all 4');
  button.click();
  await harness.fixture.whenStable();
  harness.detectChanges();
  expect(el.querySelectorAll('[data-story]').length).toBe(4);
  expect(el.querySelectorAll('.new').length).toBe(0);
});

it('opens the complete text in the same place, one story at a time', async () => {
  localStorage.setItem('brief:view', '"quick"');
  const long = 'First sentence. ' + 'More words follow here. '.repeat(12) + 'The end.';
  const story = (id: number) => ({
    ...make(id),
    content_en: { headline: `Story ${id}`, what_happened: long },
  });
  const { el, harness } = await open({ editions: [], edition: null, stories: [1, 2].map(story) });
  expect(el.textContent).toContain('First sentence.');
  expect(el.textContent).not.toContain('The end.');
  const [first, second] = el.querySelectorAll<HTMLButtonElement>('.here');
  first.click();
  harness.detectChanges();
  expect(first.getAttribute('aria-expanded')).toBe('true');
  expect(first.textContent!.trim()).toBe('Close');
  expect(el.querySelector('#' + first.getAttribute('aria-controls'))!.textContent).toContain(
    'The end.',
  );
  second.click();
  harness.detectChanges();
  expect(first.getAttribute('aria-expanded')).toBe('false');
  expect(second.getAttribute('aria-expanded')).toBe('true');
});

it('starts in Full view although an old choice says Quick', async () => {
  localStorage.setItem('brief:quick', 'true');
  const { el } = await open({ editions: [], edition: null, stories: [make(1), make(2)] });
  expect(el.querySelector('brief-full-view')).not.toBeNull();
  expect(el.querySelector('brief-quick-view')).toBeNull();
});

it('saves with the bookmark', async () => {
  const { el, harness } = await open({ editions: [], edition: null, stories: [make(1), make(2)] });
  const bookmark = el.querySelector<HTMLButtonElement>('brief-save button')!;
  expect(bookmark.getAttribute('aria-label')).toBe('Save: Story 1');
  expect(bookmark.getAttribute('aria-pressed')).toBe('false');
  bookmark.click();
  harness.detectChanges();
  expect(bookmark.getAttribute('aria-pressed')).toBe('true');
  const reading = TestBed.inject(ReadingService);
  expect(reading.saved()).toEqual([1]);
  expect(reading.message()).toBe('Saved');
});
