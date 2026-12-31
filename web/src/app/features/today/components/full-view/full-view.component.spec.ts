import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Story } from '@core/models/story.model';
import { SettingsService } from '@core/services/settings.service';
import { FullViewComponent } from './full-view.component';

const story = (id: number, category = 'pakistan', extra: Partial<Story> = {}): Story => ({
  story_id: id,
  category,
  world_region: null,
  country: category === 'pakistan' ? 'Pakistan' : 'France',
  published_at: '2026-12-29T10:00:00Z',
  image_url: null,
  content_en: { headline: `Headline ${id}`, what_happened: 'Summary sentence.' },
  content_ur: null,
  is_ai: true,
  is_update: false,
  sources: [],
  ...extra,
});

describe('FullViewComponent', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('renders lead, four row, since-email stories, and section bands', () => {
    const fixture = TestBed.createComponent(FullViewComponent);
    fixture.componentRef.setInput('stories', [
      story(1, 'pakistan'),
      story(2, 'world'),
      story(3, 'business'),
      story(4, 'technology'),
      story(5, 'sport'),
      story(6, 'pakistan', { since_email: true }),
      story(7, 'pakistan'),
      story(8, 'world'),
      story(9, 'business'),
      story(10, 'business'),
      story(11, 'business'),
      story(12, 'sport'),
      story(13, 'sport'),
      story(14, 'sport'),
    ]);
    fixture.componentRef.setInput('totals', { pakistan: 12, world: 8 });
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.lead brief-lead')).not.toBeNull();
    expect(el.querySelector('.four brief-grid')).not.toBeNull();
    expect(el.querySelector('.since h2')?.textContent).toBe('Since the last email');
    expect(el.querySelector('#Pakistan brief-main-section')).not.toBeNull();
    expect(el.querySelector('#World brief-grid.world')).not.toBeNull();
    expect(el.querySelector('.pair')).not.toBeNull();
  }, 15000);

  it('switches to print-stories layout while printing', () => {
    const fixture = TestBed.createComponent(FullViewComponent);
    TestBed.inject(SettingsService).printing.set(true);
    fixture.componentRef.setInput('stories', [story(1, 'pakistan'), story(2, 'world')]);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('brief-print-stories')).not.toBeNull();
    expect(el.querySelector('.four')).toBeNull();
  });
});
