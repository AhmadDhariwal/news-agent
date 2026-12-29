import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { it, expect, vi } from 'vitest';
import { StorySpreadComponent } from './story-spread.component';

it('keeps Urdu right to left when English is missing', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(StorySpreadComponent);
  fixture.componentRef.setInput('item', {
    content_ur: { headline: 'خبر', what_happened: 'خبر' },
    published_at: '2026-12-29',
    sources: [],
  });
  fixture.detectChanges();
  expect(fixture.nativeElement.querySelector('[lang=ur]').dir).toBe('rtl');
  expect(fixture.nativeElement.textContent).toContain('Urdu only');
});
