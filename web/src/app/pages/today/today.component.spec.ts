import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';

import { it, expect, vi } from 'vitest';
import { TodayComponent } from './today.component';

it('handles an empty edition', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  TestBed.configureTestingModule({
    providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
  });
  const fixture = TestBed.createComponent(TodayComponent);

  fixture.detectChanges();
  const http = TestBed.inject(HttpTestingController);
  http.expectOne('/api/home').flush({ stories: [], editions: [], edition: null });
  await fixture.whenStable();
  expect(fixture.nativeElement.textContent).toContain('No stories in this edition');
  http.verify();
});
