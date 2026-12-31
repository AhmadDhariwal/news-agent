import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReadingService } from '@core/services/reading.service';
import { SettingsService } from '@core/services/settings.service';
import { SettingsMenuComponent } from './settings-menu.component';

describe('SettingsMenuComponent', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('updates theme, text size, keyboard help, and closes the drawer', () => {
    const fixture = TestBed.createComponent(SettingsMenuComponent);
    const settings = TestBed.inject(SettingsService);
    const reading = TestBed.inject(ReadingService);
    reading.menu.set('settings');
    settings.hasEditions.set(true);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('10 AM, 11 AM, 3 PM, 6 PM and 9 PM');

    const [themeSelect, sizeSelect] = el.querySelectorAll('select');
    themeSelect.value = 'dark';
    themeSelect.dispatchEvent(new Event('change'));
    expect(settings.theme()).toBe('dark');

    sizeSelect.value = '3';
    sizeSelect.dispatchEvent(new Event('change'));
    expect(reading.size()).toBe(3);

    const helpBtn = el.querySelector<HTMLButtonElement>('button.keys')!;
    helpBtn.click();
    expect(reading.help()).toBe(true);

    const buttons = el.querySelectorAll<HTMLButtonElement>('button.pill');
    buttons[buttons.length - 1].click();
    expect(reading.menu()).toBe('');
  });
});
