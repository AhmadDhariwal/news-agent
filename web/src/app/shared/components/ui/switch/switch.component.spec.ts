import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReadingService } from '@core/services/reading.service';
import { SwitchComponent } from './switch.component';

describe('SwitchComponent', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('switches between Full and Quick views and updates aria-pressed', () => {
    const fixture = TestBed.createComponent(SwitchComponent);
    const reading = TestBed.inject(ReadingService);
    fixture.detectChanges();

    const [fullBtn, quickBtn] = fixture.nativeElement.querySelectorAll('button');
    expect(fullBtn.getAttribute('aria-pressed')).toBe('true');
    expect(quickBtn.getAttribute('aria-pressed')).toBe('false');

    quickBtn.click();
    fixture.detectChanges();
    expect(reading.quick()).toBe(true);
    expect(fullBtn.getAttribute('aria-pressed')).toBe('false');
    expect(quickBtn.getAttribute('aria-pressed')).toBe('true');

    fullBtn.click();
    fixture.detectChanges();
    expect(reading.quick()).toBe(false);
    expect(fullBtn.getAttribute('aria-pressed')).toBe('true');
  });
});
