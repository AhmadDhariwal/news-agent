import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FiltersService } from './filters.service';

describe('Filters', () => {
  const query$ = new BehaviorSubject(convertToParamMap({ page: '3', region: 'europe', q: 'oil' }));

  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    query$.next(convertToParamMap({ page: '3', region: 'europe', q: 'oil', lang: 'ur' }));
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

  it('reads current query values, page number and maps selected keys', () => {
    const filters = TestBed.inject(FiltersService);
    expect(filters.page()).toBe(3);
    expect(filters.value('region')).toBe('europe');
    expect(filters.value('missing')).toBe('');
    expect(filters.values('page', 'region', 'missing')).toEqual({
      page: '3',
      region: 'europe',
      missing: '',
    });

    query$.next(convertToParamMap({}));
    expect(filters.page()).toBe(1);
  });

  it('resets page on filter change, resets country on region change, and replaces URL for search', () => {
    const router = TestBed.inject(Router);
    const nav = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const filters = TestBed.inject(FiltersService);

    filters.change('region', 'americas');
    expect(nav).toHaveBeenCalledWith([], {
      queryParams: { page: null, country: null, region: 'americas' },
      queryParamsHandling: 'merge',
      replaceUrl: false,
    });

    filters.change('q', 'gas');
    expect(nav).toHaveBeenLastCalledWith([], {
      queryParams: { page: null, q: 'gas' },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });

    filters.change('date', '');
    expect(nav).toHaveBeenLastCalledWith([], {
      queryParams: { page: null, date: null },
      queryParamsHandling: 'merge',
      replaceUrl: false,
    });
  });

  it('clears all filters while keeping the active reading language', () => {
    const router = TestBed.inject(Router);
    const nav = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const filters = TestBed.inject(FiltersService);

    filters.clear();
    expect(nav).toHaveBeenCalledWith([], { queryParams: { lang: 'ur' } });
  });
});
