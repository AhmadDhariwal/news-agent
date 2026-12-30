import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';

import { it, expect, vi, afterEach } from 'vitest';
import { ReadingState } from '../../core/reading-state';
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

it('shows 4 stories of a section on a phone and the rest after a click', async () => {
  const stories = [1, 2, 3, 4, 5, 6, 7].map((id) => make(id));
  const { el, harness } = await open({ editions: [edition], edition, stories }, { width: 360 });
  expect(el.querySelectorAll('#Pakistan .card:not(.later)').length).toBe(4);
  const button = el.querySelector<HTMLButtonElement>('#Pakistan .more')!;
  expect(button.textContent?.trim()).toBe('Show 2 more');
  button.click();
  harness.detectChanges();
  expect(el.querySelectorAll('#Pakistan .later').length).toBe(0);
  expect(el.querySelector('#Pakistan .more')).toBeNull();
});

it('limits every section and links to the rest', async () => {
  const ids = (from: number, count: number) => Array.from({ length: count }, (_, i) => from + i);
  const { el } = await open({
    editions: [],
    edition: null,
    stories: [
      make(1),
      ...ids(10, 14).map((id) => make(id)),
      ...ids(30, 6).map((id) => make(id, 'business')),
      make(40, 'sport'),
    ],
  });
  expect(el.querySelectorAll('#Pakistan .card').length).toBe(10);
  expect(el.querySelectorAll('#Business .card').length).toBe(4);
  expect(el.querySelectorAll('#Sport .card.large').length).toBe(1);
  expect(el.querySelector('#Technology')).toBeNull();
  const link = el.querySelector<HTMLAnchorElement>('#Pakistan .all a')!;
  expect(link.textContent).toContain('All Pakistan news');
  expect(link.getAttribute('href')).toContain('/pakistan');
  expect(el.querySelector('#Pakistan .all')!.textContent).toContain('10 of 14 shown here');
});

it('hides the edition list when no email was sent', async () => {
  const { el } = await open({ editions: [], edition: null, stories: [make(1)] });
  expect(el.querySelector('select')).toBeNull();
  expect(el.querySelector('.screen-title')!.textContent).toContain('Latest saved news');
});

it('counts new stories, names the last visit and marks only a minority', async () => {
  localStorage.setItem('brief:last', String(now - 5 * 3600000));
  const few = [make(1, 'pakistan', 1), ...[2, 3, 4].map((id) => make(id, 'pakistan', 9))];
  const { el } = await open({ editions: [], edition: null, stories: few });
  const buttons = [...el.querySelectorAll('.news button')].map((b) => b.textContent!.trim());
  expect(buttons).toEqual(['All (4)', 'New since your last visit (1)']);
  expect(el.querySelector('.news small')!.textContent).toMatch(/Last visit: .*\d+:\d\d [AP]M/);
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
  el.querySelector<HTMLButtonElement>('.news button')!.click();
  await harness.fixture.whenStable();
  harness.detectChanges();
  expect(el.querySelectorAll('[data-story]').length).toBe(4);
  expect(el.querySelectorAll('.new').length).toBe(0);
});

it('opens a summary in Quick view and saves with the bookmark', async () => {
  localStorage.setItem('brief:quick', 'true');
  const { el, harness } = await open({ editions: [], edition: null, stories: [make(1), make(2)] });
  expect(el.querySelectorAll('brief-quick').length).toBe(2);
  expect(el.textContent).not.toContain('Summary.');
  const arrow = el.querySelector<HTMLButtonElement>('.open')!;
  arrow.click();
  harness.detectChanges();
  expect(arrow.getAttribute('aria-expanded')).toBe('true');
  expect(el.querySelector('#' + arrow.getAttribute('aria-controls'))!.textContent).toContain(
    'Summary.',
  );
  const bookmark = el.querySelector<HTMLButtonElement>('brief-save button')!;
  expect(bookmark.getAttribute('aria-label')).toBe('Save: Story 1');
  expect(bookmark.getAttribute('aria-pressed')).toBe('false');
  bookmark.click();
  harness.detectChanges();
  expect(bookmark.getAttribute('aria-pressed')).toBe('true');
  const state = TestBed.inject(ReadingState);
  expect(state.saved()).toEqual([1]);
  expect(state.message()).toBe('Saved');
});
