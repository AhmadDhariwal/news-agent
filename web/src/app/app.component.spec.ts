import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';

import { it, expect, vi } from 'vitest';
import { AppComponent } from './app.component';

it('shows the newspaper masthead', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient()] });
  const fixture = TestBed.createComponent(AppComponent);

  fixture.detectChanges();
  expect(fixture.nativeElement.querySelector('.brand').textContent).toContain('The Daily Brief');
});
