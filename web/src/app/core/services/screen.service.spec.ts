import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ScreenService } from './screen.service';

describe('Screen', () => {
  afterEach(() => vi.unstubAllGlobals());

  function createAt(width: number) {
    const listeners = new Map<string, (e: { matches: boolean }) => void>();
    vi.stubGlobal('matchMedia', (query: string) => {
      const min = Number(/min-width: (\d+)px/.exec(query)?.[1] ?? Infinity);
      return {
        matches: width >= min,
        addEventListener: (_: string, cb: (e: { matches: boolean }) => void) =>
          listeners.set(query, cb),
      };
    });
    TestBed.resetTestingModule();
    return { screen: TestBed.inject(ScreenService), listeners };
  }

  it('reports 1 column and phone=true below 700 px', () => {
    const { screen } = createAt(390);
    expect(screen.columns()).toBe(1);
    expect(screen.phone()).toBe(true);
  });

  it('scales columns across breakpoints and reacts to media query changes', () => {
    const { screen, listeners } = createAt(768);
    expect(screen.columns()).toBe(2);
    expect(screen.phone()).toBe(false);

    listeners.get('(min-width: 1100px)')?.({ matches: true });
    expect(screen.columns()).toBe(3);

    listeners.get('(min-width: 1500px)')?.({ matches: true });
    expect(screen.columns()).toBe(4);

    listeners.get('(min-width: 2200px)')?.({ matches: true });
    expect(screen.columns()).toBe(5);
  });
});
