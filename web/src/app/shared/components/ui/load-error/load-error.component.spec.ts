import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LoadErrorComponent } from './load-error.component';

describe('LoadErrorComponent', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('shows an alert message and emits retry when the button is clicked', () => {
    const fixture = TestBed.createComponent(LoadErrorComponent);
    const retries: number[] = [];
    fixture.componentInstance.retry.subscribe(() => retries.push(1));
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[role="alert"]')?.textContent).toContain(
      'The news could not be loaded.',
    );

    el.querySelector<HTMLButtonElement>('button')!.click();
    expect(retries.length).toBe(1);
  });

  it('shows Urdu error copy in Urdu mode', () => {
    localStorage.setItem('language', 'ur');
    const fixture = TestBed.createComponent(LoadErrorComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('خبریں لوڈ نہیں ہو سکیں۔');
  });
});
