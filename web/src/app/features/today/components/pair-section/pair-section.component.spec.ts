import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Story } from '@core/models/story.model';
import { PairSectionComponent } from './pair-section.component';

const story = (id: number, image_url: string | null = null): Story => ({
  story_id: id,
  category: 'sport',
  world_region: null,
  country: null,
  published_at: '2026-12-29T10:00:00Z',
  image_url,
  content_en: { headline: `Sport ${id}`, what_happened: 'Summary.' },
  content_ur: null,
  is_ai: true,
  is_update: false,
  sources: [],
});

describe('PairSectionComponent', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  afterEach(() => vi.unstubAllGlobals());

  it('promotes the first story with a picture to the top card and lists the rest as rows', () => {
    const fixture = TestBed.createComponent(PairSectionComponent);
    fixture.componentRef.setInput('stories', [
      story(1, null),
      story(2, 'https://example.org/2.jpg'),
      story(3, null),
    ]);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('brief-card.first')?.textContent).toContain('Sport 2');
    const rows = [...el.querySelectorAll('brief-row')].map((r) => r.textContent);
    expect(rows.length).toBe(2);
    expect(rows[0]).toContain('Sport 1');
    expect(rows[1]).toContain('Sport 3');
  });
});
