import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Story } from '@core/models/story.model';
import { ReadingService } from '@core/services/reading.service';
import { StoryTextComponent } from './story-text.component';

const story = (extra: Partial<Story> = {}): Story => ({
  story_id: 21,
  category: 'pakistan',
  world_region: null,
  country: 'Pakistan',
  published_at: '2026-12-29T10:00:00Z',
  image_url: null,
  content_en: {
    headline: 'English title',
    what_happened: 'English description here.',
    why_it_matters: 'English importance.',
  },
  content_ur: {
    headline: 'اردو عنوان',
    what_happened: 'اردو تفصیل یہاں ہے۔',
    why_it_matters: 'اردو اہمیت۔',
  },
  is_ai: true,
  is_update: false,
  sources: [],
  ...extra,
});

describe('StoryTextComponent', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('shows primary description and secondary headline in short mode, and expands with why_it_matters when opened', () => {
    const fixture = TestBed.createComponent(StoryTextComponent);
    const reading = TestBed.inject(ReadingService);
    fixture.componentRef.setInput('item', story());
    fixture.componentRef.setInput('length', 'short');
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.getAttribute('id')).toBe('text-21');
    expect(el.querySelector('[lang="en"] .what')?.textContent).toContain('English description');
    expect(el.querySelector('.second[lang="ur"] .also')?.textContent).toBe('اردو عنوان');
    expect(el.querySelector('.second .what')).toBeNull();
    expect(el.querySelector('.why')).toBeNull();

    reading.opened.set(21);
    fixture.detectChanges();
    expect(el.querySelector('.second .what')?.textContent).toContain('اردو تفصیل');
    expect(el.querySelectorAll('.why').length).toBe(2);
  });

  it('filters to only the second language and omits host id when only=second', () => {
    const fixture = TestBed.createComponent(StoryTextComponent);
    fixture.componentRef.setInput('item', story());
    fixture.componentRef.setInput('length', 'complete');
    fixture.componentRef.setInput('only', 'second');
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.getAttribute('id')).toBeNull();
    expect(el.querySelectorAll('div').length).toBe(1);
    expect(el.querySelector('div')?.getAttribute('lang')).toBe('ur');
  });
});
