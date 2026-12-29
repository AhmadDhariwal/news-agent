import { expect, it } from 'vitest';
import { routes } from '../../app.routes';
it('loads section routes on demand', () => {
  for (const path of [
    'pakistan',
    'world',
    'headlines',
    'search',
    'saved',
    'archive',
    'edition/:id',
    'category/:id',
  ])
    expect(routes.find((r) => r.path === path)?.loadComponent).toBeDefined();
});
