import { afterEach, expect, it, vi } from 'vitest';
import { openPage } from '../../testing/open-page';
import { ArchiveComponent } from './archive.component';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('explains the archive when no email was sent', async () => {
  const el = await openPage(ArchiveComponent, {
    path: 'archive',
    url: '/api/editions',
    answer: { page: 1, editions: [] },
  });
  expect(el.textContent).toContain(
    'Every sent email is kept here automatically. None has been sent from this database yet.',
  );
  expect(el.querySelector('.filters')).toBeNull();
});
