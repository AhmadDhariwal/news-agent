import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { OutsideCardComponent } from './outside-card.component';

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
});
afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

function show(card: object) {
  const fixture = TestBed.createComponent(OutsideCardComponent);
  fixture.componentRef.setInput('card', {
    id: 7,
    title: 'Harbour strike stops ferries',
    url: 'https://example.org/ferries',
    source: 'Bay Dispatch World',
    mark: 'Bay',
    language: 'en',
    published_at: '2026-12-31T08:00:00.000Z',
    summary: 'Ferries stayed in port on Tuesday.',
    ...card,
  });
  fixture.detectChanges();
  return { el: fixture.nativeElement as HTMLElement, fixture };
}

it('shows the headline, the unchanged summary, the name and an outside link', () => {
  const { el } = show({});
  const link = el.querySelector<HTMLAnchorElement>('a.headline')!;
  expect(el.querySelector('.label')!.textContent).toBe('From Bay');
  expect(link.textContent).toContain('Harbour strike stops ferries');
  expect(link.href).toBe('https://example.org/ferries');
  expect(link.target).toBe('_blank');
  expect(link.rel).toBe('noopener noreferrer');
  expect(el.querySelector('.what')!.textContent!.trim()).toBe('Ferries stayed in port on Tuesday.');
  expect(el.querySelector('small')!.textContent).toBe('Bay Dispatch World');
});

it('shows only the headline and the name without a summary', () => {
  const { el } = show({ summary: null, mark: 'Wire', source: 'Wire News' });
  expect(el.querySelector('.what')).toBeNull();
  expect(el.querySelector('small')!.textContent).toBe('Wire News');
});

it('keeps an Urdu headline right to left and never links to an unsafe address', () => {
  const { el } = show({ title: 'بندرگاہ پر ہڑتال', language: 'ur' });
  expect(el.querySelector<HTMLElement>('a.headline')!.dir).toBe('rtl');
  const unsafe = show({ url: 'javascript:alert(1)' }).el;
  expect(unsafe.querySelector('a')).toBeNull();
});

it('names the publisher in Urdu for an Urdu reader', () => {
  localStorage.setItem('language', 'ur');
  const { el } = show({});
  expect(el.querySelector('.label')!.textContent).toBe('Bay سے');
});
