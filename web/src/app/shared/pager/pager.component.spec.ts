import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PagerComponent } from './pager.component';

describe('PagerComponent', () => {
  const query$ = new BehaviorSubject(convertToParamMap({}));

  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    query$.next(convertToParamMap({}));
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

  it('hides both buttons on page 1 when there is no next page', () => {
    const fixture = TestBed.createComponent(PagerComponent);
    fixture.componentRef.setInput('more', false);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('button').length).toBe(0);
  });

  it('navigates to previous and next page on button click', () => {
    query$.next(convertToParamMap({ page: '2' }));
    const fixture = TestBed.createComponent(PagerComponent);
    fixture.componentRef.setInput('more', true);
    fixture.detectChanges();

    const nav = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const [prevBtn, nextBtn] = fixture.nativeElement.querySelectorAll('button');
    expect(prevBtn.textContent?.trim()).toBe('Previous');
    expect(nextBtn.textContent?.trim()).toBe('Next');

    prevBtn.click();
    expect(nav).toHaveBeenCalledWith([], {
      queryParams: { page: 1 },
      queryParamsHandling: 'merge',
      replaceUrl: false,
    });

    nextBtn.click();
    expect(nav).toHaveBeenLastCalledWith([], {
      queryParams: { page: 3 },
      queryParamsHandling: 'merge',
      replaceUrl: false,
    });
  });
});
