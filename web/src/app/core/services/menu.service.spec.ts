import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Reading } from './reading.service';
import { Menu } from './menu.service';

describe('Menu', () => {
  const query$ = new BehaviorSubject(convertToParamMap({ lang: 'en' }));

  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    query$.next(convertToParamMap({ lang: 'en' }));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { queryParamMap: query$ } },
      ],
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('builds today, section and tool entries with saved story count', () => {
    const menu = TestBed.inject(Menu);
    const reading = TestBed.inject(Reading);

    expect(menu.today()).toEqual({ id: null, link: '/', label: 'Today' });
    expect(menu.sections().map((s) => s.link)).toContain('/headlines');
    expect(menu.tools().find((t) => t.link === '/saved')?.label).toBe('Saved');

    reading.save(10);
    reading.save(20);
    expect(menu.tools().find((t) => t.link === '/saved')?.label).toBe('Saved (2)');
  });

  it('switches labels to Urdu when Urdu mode is chosen', () => {
    const menu = TestBed.inject(Menu);
    query$.next(convertToParamMap({ lang: 'ur' }));

    expect(menu.today().label).toBe('آج');
    expect(menu.sections()[0].label).toBe('پاکستان');
    expect(menu.tools().find((t) => t.link === '/archive')?.label).toBe('پرانی خبریں');
  });
});
