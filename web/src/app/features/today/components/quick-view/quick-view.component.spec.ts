import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Story } from '@core/models/story.model';
import { QuickViewComponent } from './quick-view.component';

const story = (id: number, category: string, extra: Partial<Story> = {}): Story => ({
  story_id: id,
  category,
  world_region: null,
  country: null,
  published_at: '2026-12-29T10:00:00Z',
  image_url: null,
  content_en: { headline: `Quick ${id}`, what_happened: 'Summary.' },
  content_ur: null,
  is_ai: true,
  is_update: false,
  sources: [],
  ...extra,
});

describe('QuickViewComponent', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('renders sections and a separate since-the-last-email block', () => {
    const fixture = TestBed.createComponent(QuickViewComponent);
    fixture.componentRef.setInput('stories', [
      story(1, 'pakistan'),
      story(2, 'world'),
      story(3, 'business', { since_email: true }),
    ]);
    fixture.componentRef.setInput('totals', { pakistan: 10, world: 5 });
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Since the last email');
    expect(el.querySelector('#Pakistan brief-section-header')).not.toBeNull();
    expect(el.querySelector('#World brief-section-header')).not.toBeNull();
  });

  it('shows all stories without section cap when limited is false', () => {
    const fixture = TestBed.createComponent(QuickViewComponent);
    const many = Array.from({ length: 8 }, (_, i) => story(i + 1, 'pakistan'));
    fixture.componentRef.setInput('stories', many);
    fixture.componentRef.setInput('limited', false);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('[data-story]').length).toBe(8);
  });
});
