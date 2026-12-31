import { afterEach, expect, it, vi } from 'vitest';
import { openPage } from '../../testing/open-page';
import { SavedComponent } from './saved.component';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('explains where saved stories are kept', async () => {
  localStorage.clear();
  const el = await openPage(SavedComponent, { path: 'saved', url: null });
  expect(el.textContent).toContain('kept only in this browser');
  expect(el.textContent).toContain('Nothing is saved yet');
});
