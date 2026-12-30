import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { it, expect, vi, beforeEach, afterEach } from 'vitest';
import { StoryCardComponent } from './story-card.component';

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
});
afterEach(() => vi.unstubAllGlobals());

function show(story: object) {
  const fixture = TestBed.createComponent(StoryCardComponent);
  fixture.componentRef.setInput('item', {
    story_id: 1,
    category: 'world',
    published_at: '2026-12-29',
    image_url: null,
    is_ai: true,
    sources: [],
    ...story,
  });
  fixture.detectChanges();
  return { el: fixture.nativeElement as HTMLElement, fixture };
}

it('keeps Urdu right to left when English is missing', () => {
  const { el } = show({ content_ur: { headline: 'خبر', what_happened: 'خبر' } });
  expect(el.querySelector<HTMLElement>('[lang=ur]')!.dir).toBe('rtl');
  expect(el.textContent).toContain('Urdu only');
});

it('shows a box in the colour of the section when a picture fails', () => {
  const { el, fixture } = show({
    image_url: 'https://example.org/gone.jpg',
    content_en: { headline: 'Glacier', what_happened: 'It melts.' },
  });
  expect(el.querySelector('.box')).toBeNull();
  el.querySelector('img')!.dispatchEvent(new Event('error'));
  fixture.detectChanges();
  expect(el.querySelector('img')).toBeNull();
  expect(el.querySelector('.box .headline')!.textContent).toBe('Glacier');
});

it('names the publisher of a story without AI text', () => {
  const { el } = show({
    is_ai: false,
    content_en: { headline: 'Glacier', what_happened: 'It melts.' },
    sources: [{ name: 'Harbour Post', url: 'https://example.org' }],
  });
  expect(el.textContent).toContain('from Harbour Post');
});
