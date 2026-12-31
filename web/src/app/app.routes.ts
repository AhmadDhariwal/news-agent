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
  {
    path: 'pakistan',
    loadComponent: () =>
      import('./pages/section/section.component').then((m) => m.SectionComponent),
  },
  {
    path: 'world',
    loadComponent: () =>
      import('./pages/section/section.component').then((m) => m.SectionComponent),
  },
  {
    path: 'category/:id',
    loadComponent: () =>
      import('./pages/section/section.component').then((m) => m.SectionComponent),
  },
  {
    path: 'search',
    loadComponent: () => import('./pages/search/search.component').then((m) => m.SearchComponent),
  },
  {
    path: 'saved',
    loadComponent: () => import('./pages/saved/saved.component').then((m) => m.SavedComponent),
  },
  {
    path: 'headlines',
    loadComponent: () =>
      import('./pages/headlines/headlines.component').then((m) => m.HeadlinesComponent),
  },
  {
    path: 'archive',
    loadComponent: () =>
      import('./pages/archive/archive.component').then((m) => m.ArchiveComponent),
  },
  {
    path: 'edition/:id',
    loadComponent: () =>
      import('./pages/edition/edition.component').then((m) => m.EditionComponent),
  },
  { path: '**', redirectTo: '' },
];
