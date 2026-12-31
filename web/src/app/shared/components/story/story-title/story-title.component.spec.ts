import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Story } from '@core/models/story.model';
import { ReadingService } from '@core/services/reading.service';
import { StoryTitleComponent } from './story-title.component';

const story = (extra: Partial<Story> = {}): Story => ({
  story_id: 33,
  category: 'world',
  world_region: null,
  country: null,
  published_at: '2026-12-29T10:00:00Z',
  image_url: null,
  content_en: { headline: 'Summit concludes', what_happened: 'Details.' },
  content_ur: { headline: 'اجلاس ختم ہو گیا', what_happened: 'تفصیل۔' },
  is_ai: true,
  is_update: false,
  sources: [],
  ...extra,
});

describe('StoryTitleComponent', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('renders h2 or h3 link, marks read stories, and records scroll position on click', () => {
    const fixture = TestBed.createComponent(StoryTitleComponent);
    const reading = TestBed.inject(ReadingService);
    const leaveSpy = vi.spyOn(reading, 'leave');
    fixture.componentRef.setInput('item', story());
    fixture.componentRef.setInput('level', 2);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const link = el.querySelector<HTMLAnchorElement>('h2 a.headline')!;
    expect(link.textContent?.trim()).toBe('Summit concludes');
    expect(link.getAttribute('href')).toContain('/story/33');
    expect(link.classList.contains('read')).toBe(false);

    link.click();
    expect(leaveSpy).toHaveBeenCalledOnce();

    reading.open(33);
    fixture.detectChanges();
    expect(link.classList.contains('read')).toBe(true);
  });

  it('falls back to RTL Urdu headline when English copy is absent', () => {
    const fixture = TestBed.createComponent(StoryTitleComponent);
    fixture.componentRef.setInput('item', story({ content_en: null }));
    fixture.detectChanges();

    const link = fixture.nativeElement.querySelector('h3 a.headline') as HTMLAnchorElement;
    expect(link.lang).toBe('ur');
    expect(link.dir).toBe('rtl');
    expect(link.textContent?.trim()).toBe('اجلاس ختم ہو گیا');
  });
});
