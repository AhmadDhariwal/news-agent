import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReadingService } from '@core/services/reading.service';
import { ToolsComponent } from './tools.component';

describe('ToolsComponent', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('remembers the selected reading order', () => {
    const reading = TestBed.inject(ReadingService);
    reading.order.set([4, 9]);
    expect(reading.next(4)).toBe(9);
    expect(reading.next(9)).toBeUndefined();
  });

  it('shows new count button when marker is set and toggles show=new on click', () => {
    const reading = TestBed.inject(ReadingService);
    reading.marker.set(Date.now() - 2 * 3600000);
    const nav = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    const fixture = TestBed.createComponent(ToolsComponent);
    fixture.componentRef.setInput('total', 12);
    fixture.componentRef.setInput('fresh', 3);
    fixture.detectChanges();

    const btn = fixture.nativeElement.querySelector('button.news') as HTMLButtonElement;
    expect(btn.textContent).toContain('3 new');
    btn.click();
    expect(nav).toHaveBeenCalledWith([], {
      queryParams: { show: 'new', page: null },
      queryParamsHandling: 'merge',
    });

    fixture.componentRef.setInput('fresh', 0);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Nothing new');
  });
});
