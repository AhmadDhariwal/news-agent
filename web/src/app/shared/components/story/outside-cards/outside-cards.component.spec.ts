import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { OutsideCardsComponent } from './outside-cards.component';

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
});
afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

const card = (id: number, language: string) => ({
  id,
  title: `Headline ${id}`,
  url: `https://example.org/${id}`,
  source: 'Bay Dispatch',
  mark: 'Bay',
  language,
  published_at: '2026-12-31T08:00:00.000Z',
  summary: null,
});

function show(cards: object[]) {
  const fixture = TestBed.createComponent(OutsideCardsComponent);
  fixture.componentRef.setInput('cards', cards);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

const ids = (el: HTMLElement) =>
  [...el.querySelectorAll('[data-card]')].map((item) => item.getAttribute('data-card'));

it('shows every card when both languages are read, with a title', () => {
  const el = show([card(1, 'en'), card(2, 'ur')]);
  expect(ids(el)).toEqual(['1', '2']);
  expect(el.querySelector('h3')!.textContent).toBe('From other publishers');
  expect(el.querySelector('h4')).not.toBeNull();
});

it('shows only the cards in the language of the reader', () => {
  localStorage.setItem('language', 'ur');
  expect(ids(show([card(1, 'en'), card(2, 'ur')]))).toEqual(['2']);
});

it('shows nothing without cards', () => {
  expect(show([]).querySelector('section')).toBeNull();
});

it('shows nothing when no card is in the language of the reader', () => {
  localStorage.setItem('language', 'en');
  expect(show([card(2, 'ur')]).querySelector('section')).toBeNull();
});
