import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Story } from '@core/models/story.model';
import { SettingsService } from '@core/services/settings.service';
import { StoryGridComponent } from './story-grid.component';

const story = (id: number, image_url: string | null = null): Story => ({
  story_id: id,
  category: 'world',
  world_region: 'europe',
  country: 'Italy',
  published_at: '2026-12-29T10:00:00Z',
  image_url,
  content_en: { headline: `Grid ${id}`, what_happened: 'Summary.' },
  content_ur: null,
  is_ai: true,
  is_update: false,
  sources: [],
});

describe('StoryGridComponent', () => {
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
    return TestBed.createComponent(StoryGridComponent);
  }

  it('uses rows on phone, single lead for 1 item on desktop, and 4 columns when four=true', () => {
    const phone = setup(390);
    phone.componentRef.setInput('items', [story(1), story(2)]);
    phone.detectChanges();
    expect(phone.nativeElement.querySelectorAll('brief-row').length).toBe(2);

    const single = setup(1440);
    single.componentRef.setInput('items', [story(1)]);
    single.detectChanges();
    expect(single.nativeElement.querySelector('brief-lead.single')).not.toBeNull();

    const four = setup(1150);
    four.componentRef.setInput('items', [story(1), story(2), story(3), story(4)]);
    four.componentRef.setInput('four', true);
    four.detectChanges();
    expect(four.nativeElement.querySelector('.line.columns-4.plain')).not.toBeNull();
  });

  it('switches to print-stories when printing', () => {
    const fixture = setup(1440);
    TestBed.inject(SettingsService).printing.set(true);
    fixture.componentRef.setInput('items', [story(1), story(2)]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('brief-print-stories')).not.toBeNull();
  });
});
