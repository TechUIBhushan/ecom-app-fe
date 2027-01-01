import type { Routes } from '@angular/router';
import { requireAccess } from '../../core/auth/access';
import { Account } from './account';

export const accountRoutes: Routes = [
  {
    path: '',
    component: Account,
    canActivateChild: [requireAccess()],
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: 'My account · Ecom',
        loadComponent: () => import('./profile').then((m) => m.Profile),
      },
      {
        path: 'addresses',
        title: 'Addresses · Ecom',
        loadComponent: () => import('./addresses').then((m) => m.Addresses),
      },
      {
        path: 'sessions',
        title: 'Sessions · Ecom',
        loadComponent: () => import('./sessions').then((m) => m.Sessions),
      },
      {
        path: 'notifications',
        title: 'Notifications · Ecom',
        loadComponent: () => import('./notifications').then((m) => m.Notifications),
      },
      {
        path: 'wishlist',
        title: 'Wishlist · Ecom',
        loadComponent: () => import('./wishlist').then((m) => m.Wishlist),
      },
      {
        path: 'orders',
        title: 'My orders · Ecom',
        loadComponent: () => import('./orders').then((m) => m.Orders),
      },
      {
        path: 'orders/:id',
        title: 'Order details · Ecom',
        loadComponent: () => import('./order').then((m) => m.Order),
      },
      {
        path: 'orders/:id/invoice',
        title: 'Invoice · Ecom',
        loadComponent: () => import('./invoice').then((m) => m.Invoice),
      },
      {
        path: 'returns',
        title: 'Returns · Ecom',
        loadComponent: () => import('./returns').then((m) => m.Returns),
      },
      {
        path: 'reviews',
        title: 'My reviews · Ecom',
        loadComponent: () => import('./reviews').then((m) => m.Reviews),
      },
    ],
  },
];
