import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Story } from '@core/models/story.model';
import { StoryRowComponent } from './story-row.component';

const story = (image_url: string | null): Story => ({
  story_id: 9,
  category: 'business',
  world_region: null,
  country: null,
  published_at: '2026-12-29T10:00:00Z',
  image_url,
  content_en: { headline: 'Markets climb', what_happened: 'Index rises.' },
  content_ur: null,
  is_ai: true,
  is_update: false,
  sources: [],
});

describe('StoryRowComponent', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  function setup(width: number) {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: Number(/min-width: (\d+)px/.exec(query)?.[1] ?? Infinity) <= width,
    }));
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    return TestBed.createComponent(StoryRowComponent);
  }

  it('hides the thumbnail on desktop when picture=false, but still shows it on phones', () => {
    const desktop = setup(1440);
    desktop.componentRef.setInput('item', story('https://example.org/p.jpg'));
    desktop.componentRef.setInput('picture', false);
    desktop.componentRef.setInput('label', true);
    desktop.detectChanges();
    expect(desktop.nativeElement.querySelector('brief-picture')).toBeNull();
    expect(desktop.nativeElement.querySelector('.label')?.textContent).toBe('business');

    const phone = setup(390);
    phone.componentRef.setInput('item', story('https://example.org/p.jpg'));
    phone.componentRef.setInput('picture', false);
    phone.detectChanges();
    expect(phone.nativeElement.querySelector('brief-picture')).not.toBeNull();
    expect(phone.nativeElement.querySelector('article.with-picture')).not.toBeNull();
  });
});
