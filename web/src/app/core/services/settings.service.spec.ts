import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReadingService } from './reading.service';
import { SettingsService } from './settings.service';

describe('Settings', () => {
  const query$ = new BehaviorSubject(convertToParamMap({}));
  let darkChange: ((e: { matches: boolean }) => void) | undefined;

  beforeEach(() => {
    query$.next(convertToParamMap({}));
    darkChange = undefined;
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: false,
      addEventListener: (_: string, cb: (e: { matches: boolean }) => void) => {
        if (query.includes('dark')) darkChange = cb;
      },
    }));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { queryParamMap: query$ } },
      ],
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('defaults to both, translates labels, and sets browser titles', () => {
    const settings = TestBed.inject(SettingsService);
    const title = TestBed.inject(Title);

    expect(settings.mode()).toBe('both');
    expect(settings.text('Today', 'آج')).toBe('Today');
    expect(settings.label('Pakistan')).toBe('Pakistan');
    settings.setTitle('World');
    expect(title.getTitle()).toBe('World — The Daily Brief');
    settings.setTitle();
    expect(title.getTitle()).toBe('The Daily Brief');

    query$.next(convertToParamMap({ lang: 'ur' }));
    expect(settings.ur()).toBe(true);
    expect(settings.label('Pakistan')).toBe('پاکستان');
    expect(settings.label('Unknown')).toBe('Unknown');
    settings.setTitle('دنیا');
    expect(title.getTitle()).toBe('دنیا — ڈیلی بریف');
  });

  it('handles light, dark and system themes and remembers theme and language choices', () => {
    const router = TestBed.inject(Router);
    const nav = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const settings = TestBed.inject(SettingsService);

    expect(settings.dark()).toBe(false);
    darkChange?.({ matches: true });
    expect(settings.dark()).toBe(true);

    settings.setTheme('light');
    expect(settings.dark()).toBe(false);
    expect(localStorage.getItem('theme')).toBe('light');

    settings.setTheme('dark');
    expect(settings.dark()).toBe(true);

    settings.choose('en');
    expect(localStorage.getItem('language')).toBe('en');
    expect(nav).toHaveBeenCalledWith([], {
      queryParams: { lang: 'en' },
      queryParamsHandling: 'merge',
      preserveFragment: true,
    });
  });

  it('enables onlyNew only when show=new and a previous visit marker exists', () => {
    const settings = TestBed.inject(SettingsService);
    const reading = TestBed.inject(ReadingService);
    query$.next(convertToParamMap({ show: 'new' }));
    reading.marker.set(0);
    expect(settings.onlyNew()).toBe(false);

    reading.marker.set(Date.now() - 3600000);
    expect(settings.onlyNew()).toBe(true);
  });
});
