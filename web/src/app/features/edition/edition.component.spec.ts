import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EditionComponent } from './edition.component';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
});

function setup(id = '6') {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      {
        provide: ActivatedRoute,
        useValue: {
          paramMap: of(convertToParamMap({ id })),
          queryParamMap: of(convertToParamMap({})),
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(EditionComponent);
  fixture.detectChanges();
  return { fixture, http: TestBed.inject(HttpTestingController) };
}

describe('EditionComponent', () => {
  it('renders an edition with its stories and prints on button click', async () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const { fixture, http } = setup('6');
    http.expectOne('/api/editions/6').flush({
      id: 6,
      date: '2026-12-29',
      slot: '21:00',
      stories: [
        {
          story_id: 1,
          category: 'pakistan',
          world_region: null,
          country: 'Pakistan',
          published_at: '2026-12-29T15:00:00Z',
          image_url: null,
          content_en: { headline: 'Lead story', what_happened: 'Summary.' },
          content_ur: null,
          is_ai: true,
          is_update: false,
          sources: [],
        },
      ],
    });
    await fixture.whenStable();
    fixture.detectChanges();
    http.verify();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('h1')?.textContent).toContain('29 December 2026');
    expect(el.textContent).toContain('Lead story');

    el.querySelector<HTMLButtonElement>('.head-actions > button.pill')!.click();
    expect(printSpy).toHaveBeenCalledOnce();
  });

  it('shows not-found message on 404 without retry button', async () => {
    const { fixture, http } = setup('999');
    http.expectOne('/api/editions/999').flush({}, { status: 404, statusText: 'Not Found' });
    await fixture.whenStable();
    fixture.detectChanges();
    http.verify();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('This edition was not found.');
    expect(el.querySelector('brief-load-error')).toBeNull();
    expect(TestBed.inject(Title).getTitle()).toBe('Edition not found — The Daily Brief');
  });
});
