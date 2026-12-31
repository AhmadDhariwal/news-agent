import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReadingService } from '@core/services/reading.service';
import { PhoneBarComponent } from './phone-bar.component';

describe('PhoneBarComponent', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('toggles the sections drawer above the phone bar and shows saved count', () => {
    const fixture = TestBed.createComponent(PhoneBarComponent);
    const reading = TestBed.inject(ReadingService);
    reading.save(3);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('nav.list')).toBeNull();
    expect(el.textContent).toContain('Saved (1)');

    const sectionsBtn = el.querySelector<HTMLButtonElement>('button')!;
    sectionsBtn.click();
    fixture.detectChanges();

    expect(sectionsBtn.getAttribute('aria-expanded')).toBe('true');
    const links = [...el.querySelectorAll('nav.list a')].map((a) => a.textContent?.trim());
    expect(links).toContain('Pakistan');
    expect(links).toContain('Headlines');

    sectionsBtn.click();
    fixture.detectChanges();
    expect(el.querySelector('nav.list')).toBeNull();
  });
});
