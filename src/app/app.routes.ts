import { Routes } from '@angular/router';
export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'status' },
  {
    path: 'status',
    title: 'System status · Ecom',
    loadComponent: () => import('./features/status/status-page').then((m) => m.StatusPage),
  },
  {
    path: '**',
    title: 'Page not found · Ecom',
    loadComponent: () => import('./features/not-found').then((m) => m.NotFound),
  },
];
