import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReadingService } from './reading.service';
import { SavingService } from './saving.service';
import { SettingsService } from './settings.service';

describe('Saving', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('saves and removes a story and shows a confirmation toast', () => {
    const saving = TestBed.inject(SavingService);
    const reading = TestBed.inject(ReadingService);

    saving.toggle(12);
    expect(reading.saved()).toEqual([12]);
    expect(reading.message()).toBe('Saved');

    saving.toggle(12);
    expect(reading.saved()).toEqual([]);
    expect(reading.message()).toBe('Removed from saved stories');
  });

  it('uses Urdu notifications when Urdu mode is active', () => {
    localStorage.setItem('language', 'ur');
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const saving = TestBed.inject(SavingService);
    const reading = TestBed.inject(ReadingService);
    expect(TestBed.inject(SettingsService).ur()).toBe(true);

    saving.toggle(5);
    expect(reading.message()).toBe('محفوظ ہو گئی');

    saving.toggle(5);
    expect(reading.message()).toBe('محفوظ خبروں سے ہٹا دی گئی');
  });
});
