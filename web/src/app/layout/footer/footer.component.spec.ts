import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SettingsService } from '@core/services/settings.service';
import { FooterComponent } from './footer.component';

describe('FooterComponent', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('adapts schedule copy to whether editions exist and links to Archive', () => {
    const fixture = TestBed.createComponent(FooterComponent);
    const settings = TestBed.inject(SettingsService);

    settings.hasEditions.set(false);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Today shows the latest saved news.');
    expect(el.querySelector('a')?.getAttribute('href')).toContain('/archive');

    settings.hasEditions.set(true);
    fixture.detectChanges();
    expect(el.textContent).toContain('10 AM, 11 AM, 3 PM, 6 PM and 9 PM');
  });

  it('renders Urdu copy when Urdu mode is active', () => {
    localStorage.setItem('language', 'ur');
    const fixture = TestBed.createComponent(FooterComponent);
    TestBed.inject(SettingsService).hasEditions.set(true);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('پرانے شمارے یہاں پڑھیں');
  });
});
