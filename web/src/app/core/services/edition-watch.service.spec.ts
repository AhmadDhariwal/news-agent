import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EditionWatchService, RETURN_CHECK_MS } from './edition-watch.service';
import { formatSlotTime } from '@core/utils/format.util';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function setVisibility(state: 'hidden' | 'visible') {
  Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
}

describe('EditionWatch', () => {
  it('formats slot times cleanly in English and Urdu', () => {
    expect(formatSlotTime('15:00', false)).toBe('3:00 PM');
    expect(formatSlotTime('15:00', true)).toBe('دوپہر 3:00');
    expect(formatSlotTime('21:00', true)).toBe('رات 9:00');
    expect(formatSlotTime('10:00', true)).toBe('صبح 10:00');
  });

  it('does not check before 10 minutes and checks once on return after 10 minutes', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const watch = TestBed.inject(EditionWatchService);
    const http = TestBed.inject(HttpTestingController);
    watch.record(5);

    // Hidden for 5 minutes -> no check on return
    setVisibility('hidden');
    watch.onVisibilityChange(1_000_000);
    setVisibility('visible');
    watch.onVisibilityChange(1_000_000 + RETURN_CHECK_MS - 1000);
    http.expectNone('/api/editions?page=1');
    expect(watch.newer()).toBeNull();

    // Hidden for 10+ minutes -> checks once on return and shows button without reloading
    setVisibility('hidden');
    watch.onVisibilityChange(2_000_000);
    http.expectNone('/api/editions?page=1');
    setVisibility('visible');
    watch.onVisibilityChange(2_000_000 + RETURN_CHECK_MS);
    const req = http.expectOne('/api/editions?page=1');
    req.flush({ editions: [{ id: 6, date: '2026-12-30', slot: '15:00' }] });

    expect(watch.newer()?.id).toBe(6);
    expect(watch.buttonLabel()).toBe('New edition: 3:00 PM');
    expect(watch.refreshTick()).toBe(0);

    // Clicking button clears notice and signals refresh
    watch.openNewer();
    expect(watch.newer()).toBeNull();
    expect(watch.refreshTick()).toBe(1);
    http.verify();
  });
});
