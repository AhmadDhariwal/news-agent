import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageChoiceComponent } from './language-choice.component';

describe('LanguageChoiceComponent', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('marks the active language pressed and switches language on click', () => {
    const fixture = TestBed.createComponent(LanguageChoiceComponent);
    const router = TestBed.inject(Router);
    const nav = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-lang="both"]')?.getAttribute('aria-pressed')).toBe('true');
    expect(el.querySelector('[data-lang="ur"]')?.getAttribute('lang')).toBe('ur');

    el.querySelector<HTMLButtonElement>('[data-lang="ur"]')!.click();
    expect(localStorage.getItem('language')).toBe('ur');
    expect(nav).toHaveBeenCalledWith([], {
      queryParams: { lang: 'ur' },
      queryParamsHandling: 'merge',
      preserveFragment: true,
    });
  });
});
