import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReadingService } from '@core/services/reading.service';
import { SettingsService } from '@core/services/settings.service';
import { HeaderComponent } from './header.component';

describe('HeaderComponent', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('shows the masthead, optional demo badge, and toggles the settings drawer', () => {
    const fixture = TestBed.createComponent(HeaderComponent);
    const settings = TestBed.inject(SettingsService);
    const reading = TestBed.inject(ReadingService);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.brand')?.textContent).toContain('The Daily Brief');
    expect(el.querySelector('.day')?.textContent).not.toContain('Demo data');

    settings.demo.set(true);
    fixture.detectChanges();
    expect(el.querySelector('.day')?.textContent).toContain('Demo data');

    const btn = el.querySelector<HTMLButtonElement>('button.settings')!;
    expect(btn.getAttribute('aria-expanded')).toBe('false');
    btn.click();
    fixture.detectChanges();
    expect(reading.menu()).toBe('settings');
    expect(btn.getAttribute('aria-expanded')).toBe('true');

    btn.click();
    fixture.detectChanges();
    expect(reading.menu()).toBe('');
  });
});
