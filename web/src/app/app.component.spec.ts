import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';

import { it, expect, vi, afterEach } from 'vitest';
import { AppComponent } from './app.component';
import { SettingsService } from '@core/services/settings.service';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('shows the newspaper masthead and adapts footer when no email was sent', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient()] });
  const fixture = TestBed.createComponent(AppComponent);
  const settings = TestBed.inject(SettingsService);

  settings.hasEditions.set(false);
  fixture.detectChanges();
  expect(fixture.nativeElement.querySelector('.brand').textContent).toContain('The Daily Brief');
  expect(fixture.nativeElement.querySelector('footer').textContent).not.toContain(
    'Today shows the newest email',
  );
  expect(fixture.nativeElement.querySelector('footer').textContent).toContain(
    'Today shows the latest saved news',
  );

  settings.hasEditions.set(true);
  fixture.detectChanges();
  expect(fixture.nativeElement.querySelector('footer').textContent).toContain(
    'Today shows the newest email',
  );
});
