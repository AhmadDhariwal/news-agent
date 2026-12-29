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
  { path: '**', redirectTo: '' },
];
