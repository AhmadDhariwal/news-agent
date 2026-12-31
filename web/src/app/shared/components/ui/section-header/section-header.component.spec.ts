import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Section } from '@core/utils/arrange.util';
import { SectionHeaderComponent } from './section-header.component';

const pakistan: Section = {
  id: 'pakistan',
  name: 'Pakistan',
  ur: 'پاکستان',
  link: '/pakistan',
  stories: [],
};

describe('SectionHeaderComponent', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  function setup(width: number, lang = 'both') {
    localStorage.setItem('language', lang);
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: Number(/min-width: (\d+)px/.exec(query)?.[1] ?? Infinity) <= width,
    }));
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    return TestBed.createComponent(SectionHeaderComponent);
  }

  it('renders both English and Urdu headings in both mode and formats long/middle/short links', () => {
    const fixture = setup(1440, 'both');
    fixture.componentRef.setInput('section', pakistan);
    fixture.componentRef.setInput('total', 19);
    fixture.componentRef.setInput('link', 'long');
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('h2 [lang="en"]')?.textContent).toBe('Pakistan');
    expect(el.querySelector('h2 [lang="ur"]')?.textContent).toBe('پاکستان');
    expect(el.querySelector('a')?.textContent).toBe('All 19 Pakistan stories');

    fixture.componentRef.setInput('link', 'middle');
    fixture.detectChanges();
    expect(el.querySelector('a')?.textContent).toBe('All 19 stories');

    fixture.componentRef.setInput('link', 'short');
    fixture.detectChanges();
    expect(el.querySelector('a')?.textContent).toBe('All 19 ');
  });

  it('shortens the link label on phones and renders Urdu-only heading in Urdu mode', () => {
    const fixture = setup(390, 'ur');
    fixture.componentRef.setInput('section', pakistan);
    fixture.componentRef.setInput('total', 12);
    fixture.componentRef.setInput('link', 'long');
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('h2 [lang="en"]')).toBeNull();
    expect(el.querySelector('h2 [lang="ur"]')?.textContent).toBe('پاکستان');
    expect(el.querySelector('a')?.textContent).toBe('تمام 12 ');
  });
});
