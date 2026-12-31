import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { Story } from '@core/models/story.model';
import { PrintStoriesComponent } from './print-stories.component';

const story = (extra: Partial<Story> = {}): Story => ({
  story_id: 1,
  category: 'pakistan',
  world_region: null,
  country: 'Pakistan',
  published_at: '2026-12-29T10:00:00Z',
  image_url: 'https://example.org/pic.jpg',
  content_en: { headline: 'English headline', what_happened: 'English text.' },
  content_ur: { headline: 'اردو سرخی', what_happened: 'اردو متن۔' },
  is_ai: true,
  is_update: false,
  sources: [{ name: 'Geo', title: 'T', url: 'https://geo.example/1', label: 'state' }],
  ...extra,
});

describe('PrintStoriesComponent', () => {
  it('renders both English and Urdu copies, image, and source URLs with chosen heading level', () => {
    const fixture = TestBed.createComponent(PrintStoriesComponent);
    fixture.componentRef.setInput('items', [story()]);
    fixture.componentRef.setInput('level', 2);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.copy.pair')).not.toBeNull();
    expect(el.querySelectorAll('h2.headline').length).toBe(2);
    expect(el.querySelector('[lang="ur"]')?.getAttribute('dir')).toBe('rtl');
    expect(el.querySelector('img')?.getAttribute('src')).toBe('https://example.org/pic.jpg');
    expect(el.querySelector('.sources')?.textContent).toContain('https://geo.example/1');
    expect(el.querySelector('.sources')?.textContent).toContain('(state)');
  });

  it('omits image and pair class when picture and second language are missing', () => {
    const fixture = TestBed.createComponent(PrintStoriesComponent);
    fixture.componentRef.setInput('items', [story({ image_url: null, content_ur: null })]);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.copy.pair')).toBeNull();
    expect(el.querySelector('h3.headline')?.textContent).toBe('English headline');
    expect(el.querySelector('img')).toBeNull();
  });
});
