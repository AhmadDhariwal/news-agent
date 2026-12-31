import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReadingService } from '@core/services/reading.service';
import { SectionMenuComponent } from './section-menu.component';

describe('SectionMenuComponent', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('lists Today, all sections, Headlines, and the tools links', () => {
    const fixture = TestBed.createComponent(SectionMenuComponent);
    TestBed.inject(ReadingService).save(9);
    fixture.detectChanges();

    const labels = [...fixture.nativeElement.querySelectorAll('a')].map((a: Element) =>
      a.textContent?.trim(),
    );
    expect(labels[0]).toBe('Today');
    expect(labels).toContain('Pakistan');
    expect(labels).toContain('World');
    expect(labels).toContain('Headlines');
    expect(labels).toContain('Search');
    expect(labels).toContain('Archive');
    expect(labels).toContain('Saved (1)');
  });
});
