import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReportsComponent } from './reports.component';

describe('ReportsComponent', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  afterEach(() => vi.unstubAllGlobals());

  it('renders only safe source links with optional ownership labels and titles', () => {
    const fixture = TestBed.createComponent(ReportsComponent);
    fixture.componentRef.setInput('sources', [
      { name: 'Geo News', title: 'Budget passed', url: 'https://geo.example/1' },
      { name: 'State TV', title: '', url: 'https://state.example/2', label: 'state media' },
      { name: 'Bad', title: 'Blocked', url: 'javascript:alert(1)' },
    ]);
    fixture.detectChanges();

    const links = [...fixture.nativeElement.querySelectorAll('a')] as HTMLAnchorElement[];
    expect(links.length).toBe(2);
    expect(links[0].href).toBe('https://geo.example/1');
    expect(links[0].querySelector('b')?.textContent).toBe('Geo News');
    expect(links[0].querySelector('bdi')?.textContent).toBe('Budget passed');
    expect(links[1].querySelector('b')?.textContent).toBe('State TV (state media)');
    expect(links[1].querySelector('bdi')).toBeNull();
  });
});
