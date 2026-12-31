import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Story } from '@core/models/story.model';
import { StoryLeadComponent } from './story-lead.component';

const story = (extra: Partial<Story> = {}): Story => ({
  story_id: 1,
  category: 'pakistan',
  world_region: null,
  country: 'Pakistan',
  published_at: '2026-12-29T10:00:00Z',
  image_url: 'https://example.org/lead.jpg',
  content_en: { headline: 'Main headline', what_happened: 'Complete text.' },
  content_ur: { headline: 'اہم سرخی', what_happened: 'مکمل متن۔' },
  is_ai: true,
  is_update: false,
  sources: [
    { name: 'Geo', title: 'A', url: 'https://geo.example/1' },
    { name: 'Aaj', title: 'B', url: 'https://aaj.example/2' },
  ],
  ...extra,
});

describe('StoryLeadComponent', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('shows label, picture, and source count for main lead without Read here', () => {
    const fixture = TestBed.createComponent(StoryLeadComponent);
    fixture.componentRef.setInput('item', story());
    fixture.componentRef.setInput('kind', 'main');
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('article.main')).not.toBeNull();
    expect(el.querySelector('.label')?.textContent).toBe('pakistan');
    expect(el.querySelector('brief-picture img')?.getAttribute('fetchpriority')).toBe('high');
    expect(el.textContent).toContain('2 sources');
    expect(el.querySelector('button.here')).toBeNull();
  });

  it('shows coloured box when section lead has no picture, and plain single style without box', () => {
    const fixture = TestBed.createComponent(StoryLeadComponent);
    fixture.componentRef.setInput('item', story({ image_url: null }));
    fixture.componentRef.setInput('kind', 'section');
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.side .box')).not.toBeNull();

    fixture.componentRef.setInput('kind', 'single');
    fixture.detectChanges();
    expect(el.querySelector('article.plain')).not.toBeNull();
    expect(el.querySelector('.side .box')).toBeNull();
    expect(el.querySelector('button.here')).not.toBeNull();
  });
});
