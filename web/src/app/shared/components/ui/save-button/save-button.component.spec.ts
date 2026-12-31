import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Story } from '@core/models/story.model';
import { ReadingService } from '@core/services/reading.service';
import { SaveButtonComponent } from './save-button.component';

const story = (extra: Partial<Story> = {}): Story => ({
  story_id: 7,
  category: 'world',
  world_region: null,
  country: null,
  published_at: '2026-12-29T10:00:00Z',
  image_url: null,
  content_en: { headline: 'Bridge opens', what_happened: 'Details.' },
  content_ur: { headline: 'پل کھل گیا', what_happened: 'تفصیل۔' },
  is_ai: true,
  is_update: false,
  sources: [],
  ...extra,
});

describe('SaveButtonComponent', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('toggles saved state and updates aria-pressed and tooltip on click', () => {
    const fixture = TestBed.createComponent(SaveButtonComponent);
    fixture.componentRef.setInput('item', story());
    fixture.detectChanges();

    const btn = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    expect(btn.getAttribute('aria-label')).toBe('Save: Bridge opens');
    expect(btn.getAttribute('aria-pressed')).toBe('false');
    expect(btn.title).toBe('Save');

    btn.click();
    fixture.detectChanges();
    expect(btn.getAttribute('aria-pressed')).toBe('true');
    expect(btn.title).toBe('Saved');
    expect(TestBed.inject(ReadingService).saved()).toEqual([7]);

    btn.click();
    fixture.detectChanges();
    expect(btn.getAttribute('aria-pressed')).toBe('false');
    expect(TestBed.inject(ReadingService).saved()).toEqual([]);
  });

  it('falls back to Urdu headline when English is missing', () => {
    const fixture = TestBed.createComponent(SaveButtonComponent);
    fixture.componentRef.setInput('item', story({ content_en: null }));
    fixture.detectChanges();

    const btn = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    expect(btn.getAttribute('aria-label')).toBe('Save: پل کھل گیا');
  });
});
