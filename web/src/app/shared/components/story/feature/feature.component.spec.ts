import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Story } from '@core/models/story.model';
import { ReadingService } from '@core/services/reading.service';
import { FeatureComponent } from './feature.component';

const story = (id: number): Story => ({
  story_id: id,
  category: 'world',
  world_region: 'europe',
  country: 'Spain',
  published_at: '2026-12-29T10:00:00Z',
  image_url: null,
  content_en: { headline: `Story ${id}`, what_happened: 'Summary.' },
  content_ur: null,
  is_ai: true,
  is_update: false,
  sources: [],
});

describe('FeatureComponent', () => {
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
    return TestBed.createComponent(FeatureComponent);
  }

  it('shows a lead story plus grid on desktop and a large card on phone', () => {
    const desktop = setup(1440);
    desktop.componentRef.setInput('items', [story(1), story(2), story(3)]);
    desktop.detectChanges();
    expect(desktop.nativeElement.querySelector('brief-lead.large')).not.toBeNull();
    expect(desktop.nativeElement.querySelector('brief-grid')).not.toBeNull();

    const phone = setup(390);
    phone.componentRef.setInput('items', [story(1), story(2)]);
    phone.detectChanges();
    expect(phone.nativeElement.querySelector('brief-card.large')).not.toBeNull();
    expect(phone.nativeElement.querySelector('brief-lead')).toBeNull();
  });

  it('puts every story into the grid in Quick view without a large lead', () => {
    const fixture = setup(1440);
    TestBed.inject(ReadingService).setQuick(true);
    fixture.componentRef.setInput('items', [story(1), story(2)]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('brief-lead')).toBeNull();
    expect(fixture.nativeElement.querySelectorAll('brief-grid [data-story]').length).toBe(2);
  });
});
