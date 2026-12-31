import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Story } from '@core/models/story.model';
import { ReadingService } from '@core/services/reading.service';
import { StoryMetaComponent } from './story-meta.component';

const story = (extra: Partial<Story> = {}): Story => ({
  story_id: 14,
  category: 'world',
  world_region: 'europe',
  country: 'Norway',
  published_at: new Date(Date.now() - 30 * 60000).toISOString(),
  created_at: new Date(Date.now() - 10 * 60000).toISOString(),
  image_url: null,
  content_en: { headline: 'Oslo deal', what_happened: 'Summary.' },
  content_ur: null,
  is_ai: true,
  is_update: false,
  video: { youtube_id: 'dQw4w9WgXcQ', title: 'Clip', channel: 'TV' },
  sources: [
    { name: 'Nordic Post', title: 'T', url: 'https://nordic.example/1', label: 'state' },
    { name: 'Other', title: 'T2', url: 'https://other.example/2' },
  ],
  ...extra,
});

describe('StoryMetaComponent', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    vi.spyOn(window, 'scrollBy').mockImplementation(() => {});
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('displays New badge, country, source count, language notice, video, and state label', () => {
    const reading = TestBed.inject(ReadingService);
    reading.marker.set(Date.now() - 3600000);
    reading.marks.set(true);

    const fixture = TestBed.createComponent(StoryMetaComponent);
    fixture.componentRef.setInput('item', story());
    fixture.componentRef.setInput('place', true);
    fixture.componentRef.setInput('sources', true);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('strong.new')?.textContent).toBe('New');
    const note = el.querySelector('.full-note')?.textContent ?? '';
    expect(note).toContain('Norway');
    expect(note).toContain('2 sources');
    expect(note).toContain('English only');
    expect(note).toContain('Video');
    expect(note).toContain('Nordic Post (state)');
  });

  it('toggles Read here / Close state on click and hides Read here when disabled', () => {
    const fixture = TestBed.createComponent(StoryMetaComponent);
    const reading = TestBed.inject(ReadingService);
    fixture.componentRef.setInput('item', story());
    fixture.detectChanges();

    const btn = fixture.nativeElement.querySelector('button.here') as HTMLButtonElement;
    expect(btn.textContent?.trim()).toBe('Read here');
    expect(btn.getAttribute('aria-expanded')).toBe('false');

    btn.click();
    fixture.detectChanges();
    expect(reading.opened()).toBe(14);
    expect(btn.textContent?.trim()).toBe('Close');
    expect(btn.getAttribute('aria-expanded')).toBe('true');

    btn.click();
    fixture.detectChanges();
    expect(reading.opened()).toBeNull();

    fixture.componentRef.setInput('readHere', false);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('button.here')).toBeNull();
  });
});
