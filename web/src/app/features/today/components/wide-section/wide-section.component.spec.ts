import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Story } from '@core/models/story.model';
import { WideSectionComponent } from './wide-section.component';

const story = (id: number, image_url: string | null = null): Story => ({
  story_id: id,
  category: 'business',
  world_region: null,
  country: null,
  published_at: '2026-12-29T10:00:00Z',
  image_url,
  content_en: { headline: `Business ${id}`, what_happened: 'Short summary.' },
  content_ur: null,
  is_ai: true,
  is_update: false,
  sources: [],
});

describe('WideSectionComponent', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  function createAt(width: number) {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: Number(/min-width: (\d+)px/.exec(query)?.[1] ?? Infinity) <= width,
    }));
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    return TestBed.createComponent(WideSectionComponent);
  }

  it('places secondary stories beside the lead on wide screens and forwards flip', () => {
    const fixture = createAt(1440);
    fixture.componentRef.setInput('stories', [
      story(1, 'https://example.org/1.jpg'),
      story(2),
      story(3),
    ]);
    fixture.componentRef.setInput('flip', true);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('brief-lead article.flip')).not.toBeNull();
    expect(el.querySelectorAll('brief-lead brief-row').length).toBe(2);
    expect(el.querySelector('brief-grid.below')).toBeNull();
  });

  it('moves beside stories into the grid below on 2-column tablet width', () => {
    const fixture = createAt(768);
    fixture.componentRef.setInput('stories', [
      story(1, 'https://example.org/1.jpg'),
      story(2),
      story(3),
    ]);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('brief-lead brief-row').length).toBe(0);
    expect(el.querySelector('brief-grid.below')).not.toBeNull();
  });
});
