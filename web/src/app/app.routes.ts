import { Routes } from '@angular/router';
export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./pages/today/today.component').then((m) => m.TodayComponent),
  },
  {
    path: 'story/:id',
    loadComponent: () => import('./pages/story/story.component').then((m) => m.StoryComponent),
  },
  ...[
    'pakistan',
    'world',
    'category/:id',
    'search',
    'saved',
    'headlines',
    'archive',
    'edition/:id',
  ].map((path) => ({
    path,
    loadComponent: () => import('./pages/browse/browse.component').then((m) => m.BrowseComponent),
  })),
  { path: '**', redirectTo: '' },
];
