import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReadingService } from '@core/services/reading.service';
import { ShortcutsDirective } from './shortcuts.directive';

describe('ShortcutsDirective', () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    container = document.createElement('div');
    container.innerHTML =
      '<input type="text" /><a href="#1" data-story="10">First</a><a href="#2" data-story="20">Second</a>';
    document.body.appendChild(container);
  });

  afterEach(() => {
    container.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('handles ?, Escape, /, j, k, and s shortcuts and ignores typing inside inputs', () => {
    const directive = TestBed.runInInjectionContext(() => new ShortcutsDirective());
    const router = TestBed.inject(Router);
    const nav = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const reading = TestBed.inject(ReadingService);

    const links = [...container.querySelectorAll('[data-story]')] as HTMLElement[];
    for (const link of links) {
      Object.defineProperty(link, 'offsetParent', { value: document.body, configurable: true });
      link.scrollIntoView = vi.fn();
    }

    directive.key(new KeyboardEvent('keydown', { key: '?' }));
    expect(reading.help()).toBe(true);

    reading.menu.set('settings');
    directive.key(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(reading.help()).toBe(false);
    expect(reading.menu()).toBe('');

    directive.key(new KeyboardEvent('keydown', { key: '/' }));
    expect(nav).toHaveBeenCalledWith(['/search'], { queryParams: { lang: 'both' } });

    directive.key(new KeyboardEvent('keydown', { key: 'j' }));
    expect(document.activeElement).toBe(links[0]);
    directive.key(new KeyboardEvent('keydown', { key: 'j' }));
    expect(document.activeElement).toBe(links[1]);
    directive.key(new KeyboardEvent('keydown', { key: 'k' }));
    expect(document.activeElement).toBe(links[0]);

    directive.key(new KeyboardEvent('keydown', { key: 's' }));
    expect(reading.saved()).toEqual([10]);

    const input = container.querySelector('input') as HTMLInputElement;
    const inputEvent = new KeyboardEvent('keydown', { key: '?' });
    Object.defineProperty(inputEvent, 'target', { value: input });
    directive.key(inputEvent);
    expect(reading.help()).toBe(false);
  });
});
