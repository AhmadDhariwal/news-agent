import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StayPutService } from './stay-put.service';

describe('StayPut', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.documentElement.style.removeProperty('overflow-anchor');
  });

  it('scrolls by the vertical shift caused by a change and restores overflow-anchor', () => {
    const stay = TestBed.inject(StayPutService);
    const app = TestBed.inject(ApplicationRef);
    const tick = vi.spyOn(app, 'tick').mockImplementation(() => {});
    const scrollBy = vi.spyOn(window, 'scrollBy').mockImplementation(() => {});
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      frames.push(cb);
      return frames.length;
    });

    let top = 120;
    const el = { getBoundingClientRect: () => ({ top }) } as unknown as Element;

    stay.around(el, () => {
      expect(document.documentElement.style.getPropertyValue('overflow-anchor')).toBe('none');
      top = 185;
    });

    expect(tick).toHaveBeenCalledOnce();
    expect(scrollBy).toHaveBeenCalledWith(0, 65);

    // Two animation frames clear overflow-anchor.
    frames.shift()?.(0);
    expect(document.documentElement.style.getPropertyValue('overflow-anchor')).toBe('none');
    frames.shift()?.(0);
    expect(document.documentElement.style.getPropertyValue('overflow-anchor')).toBe('');
  });
});
