import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';

import { it, expect, vi, afterEach } from 'vitest';
import { TodayComponent } from './today.component';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('handles an empty edition', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  TestBed.configureTestingModule({
    providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
  });
  const fixture = TestBed.createComponent(TodayComponent);

  fixture.detectChanges();
  const http = TestBed.inject(HttpTestingController);
  http.expectOne('/api/home').flush({ stories: [], editions: [], edition: null });
  await fixture.whenStable();
  fixture.detectChanges();
  expect(fixture.nativeElement.textContent).toContain('No stories in this edition');
  expect(TestBed.inject(Title).getTitle()).toBe('Today — The Daily Brief');
  http.verify();
});

it('collapses stories beyond 4 in a section on phone and expands on click', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  TestBed.configureTestingModule({
    providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
  });
  const fixture = TestBed.createComponent(TodayComponent);
  fixture.detectChanges();
  const http = TestBed.inject(HttpTestingController);
  const make = (id: number) => ({
    story_id: id,
    category: 'pakistan',
    world_region: null,
    country: 'Pakistan',
    published_at: '2026-12-29T10:00:00Z',
    image_url: null,
    content_en: { headline: `Story ${id}`, what_happened: 'Summary.' },
    content_ur: null,
    is_ai: true,
    is_update: false,
    sources: [],
  });
  // Lead + 6 Pakistan stories
  http.expectOne('/api/home').flush({
    editions: [{ id: 6, date: '2026-12-29', slot: '21:00' }],
    edition: { id: 6, date: '2026-12-29', slot: '21:00' },
    stories: [1, 2, 3, 4, 5, 6, 7].map(make),
  });
  await fixture.whenStable();
  fixture.detectChanges();
  const el: HTMLElement = fixture.nativeElement;
  expect(el.querySelectorAll('#Pakistan .extra-item').length).toBe(2);
  const btn = el.querySelector<HTMLButtonElement>('#Pakistan .more-section');
  expect(btn?.textContent?.trim()).toBe('Show all 6');
  btn?.click();
  fixture.detectChanges();
  expect(el.querySelectorAll('#Pakistan .extra-item').length).toBe(0);
  expect(el.querySelector('#Pakistan .more-section')).toBeNull();
  http.verify();
});
