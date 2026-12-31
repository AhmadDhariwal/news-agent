import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Story } from '@core/models/story.model';
import { MainSectionComponent } from './main-section.component';

const story = (id: number, image_url: string | null = null): Story => ({
  story_id: id,
  category: 'pakistan',
  world_region: null,
  country: 'Pakistan',
  published_at: '2026-12-29T10:00:00Z',
  image_url,
  content_en: { headline: `Pakistan ${id}`, what_happened: 'Summary.' },
  content_ur: null,
  is_ai: true,
  is_update: false,
  sources: [],
});

describe('MainSectionComponent', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  afterEach(() => vi.unstubAllGlobals());

  it('renders a large featured card, beside rows, and a grid below when enough stories have pictures', () => {
    const fixture = TestBed.createComponent(MainSectionComponent);
    fixture.componentRef.setInput('stories', [
      story(1, 'https://example.org/1.jpg'),
      story(2),
      story(3),
      story(4),
      story(5),
      story(6),
    ]);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.top brief-card.first')).not.toBeNull();
    expect(el.querySelectorAll('.beside brief-row').length).toBe(3);
    expect(el.querySelector('brief-grid.below')).not.toBeNull();
  });

  it('falls back to a plain grid when no story has a picture', () => {
    const fixture = TestBed.createComponent(MainSectionComponent);
    fixture.componentRef.setInput('stories', [story(1), story(2)]);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.top')).toBeNull();
    expect(el.querySelector('brief-grid')).not.toBeNull();
  });
});
