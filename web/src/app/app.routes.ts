import { Routes } from '@angular/router';
export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('@features/today/today.component').then((m) => m.TodayComponent),
  },
  {
    path: 'story/:id',
    loadComponent: () => import('@features/story/story.component').then((m) => m.StoryComponent),
  },
  {
    path: 'pakistan',
    loadComponent: () =>
      import('@features/section/section.component').then((m) => m.SectionComponent),
  },
  {
    path: 'world',
    loadComponent: () =>
      import('@features/section/section.component').then((m) => m.SectionComponent),
  },
  {
    path: 'category/:id',
    loadComponent: () =>
      import('@features/section/section.component').then((m) => m.SectionComponent),
  },
  {
    path: 'search',
    loadComponent: () => import('@features/search/search.component').then((m) => m.SearchComponent),
  },
  {
    path: 'saved',
    loadComponent: () => import('@features/saved/saved.component').then((m) => m.SavedComponent),
  },
  {
    path: 'headlines',
    loadComponent: () =>
      import('@features/headlines/headlines.component').then((m) => m.HeadlinesComponent),
  },
  {
    path: 'archive',
    loadComponent: () =>
      import('@features/archive/archive.component').then((m) => m.ArchiveComponent),
  },
  {
    path: 'edition/:id',
    loadComponent: () =>
      import('@features/edition/edition.component').then((m) => m.EditionComponent),
  },
  { path: '**', redirectTo: '' },
];
