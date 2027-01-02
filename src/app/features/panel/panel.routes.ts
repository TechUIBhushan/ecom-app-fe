import { inject } from '@angular/core';
import { RedirectCommand, Router, type ResolveFn, type Routes } from '@angular/router';
import { map, catchError, of, timeout } from 'rxjs';
import { requireAccess } from '../../core/auth/access';
import { PanelService } from '../../core/generated/services/panel.service';
import { Panel, type Shop, permitted } from './panel';

const membership: ResolveFn<Shop> = (route) => {
  const router = inject(Router);
  const storeId = route.paramMap.get('storeId')!;
  const forbidden = new RedirectCommand(router.parseUrl('/forbidden'));
  if (!/^[a-f0-9]{24}$/.test(storeId)) return forbidden;
  return inject(PanelService)
    .myStores({ storeId })
    .pipe(
      timeout(15000),
      map(({ data }) => {
        const shop = data[0];
        return shop && permitted(shop, route.firstChild?.data['access']) ? shop : forbidden;
      }),
      catchError(() => of(new RedirectCommand(router.parseUrl('/panel?retry=1')))),
    );
};

export const panelRoutes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Store panel · Ecom',
    canActivate: [requireAccess()],
    loadComponent: () => import('./stores').then((m) => m.Stores),
  },
  {
    path: ':storeId',
    component: Panel,
    canActivateChild: [requireAccess()],
    resolve: { shop: membership },
    runGuardsAndResolvers: 'always',
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'orders' },
      {
        path: 'dashboard',
        title: 'Dashboard · Ecom',
        data: { access: 'manager' },
        loadComponent: () => import('./dashboard').then((m) => m.Dashboard),
      },
      {
        path: 'products',
        title: 'Store products · Ecom',
        loadComponent: () => import('./products').then((m) => m.Products),
      },
      {
        path: 'warehouses',
        title: 'Warehouses · Ecom',
        loadComponent: () => import('./warehouses').then((m) => m.Warehouses),
      },
      {
        path: 'inventory',
        title: 'Inventory · Ecom',
        loadComponent: () => import('./inventory').then((m) => m.Inventory),
      },
      {
        path: 'orders',
        title: 'Store orders · Ecom',
        loadComponent: () => import('./fulfillment').then((m) => m.StoreOrders),
      },
      {
        path: 'orders/:id',
        title: 'Order fulfillment · Ecom',
        loadComponent: () => import('./fulfillment').then((m) => m.Fulfillment),
      },
      {
        path: 'returns',
        title: 'Store returns · Ecom',
        loadComponent: () => import('./returns').then((m) => m.StoreReturns),
      },
      {
        path: 'coupons',
        title: 'Coupons · Ecom',
        data: { access: 'manager' },
        loadComponent: () => import('./coupons').then((m) => m.Coupons),
      },
      {
        path: 'staff',
        title: 'Staff · Ecom',
        data: { access: 'owner' },
        loadComponent: () => import('./staff').then((m) => m.Staff),
      },
      {
        path: 'settings',
        title: 'Store settings · Ecom',
        data: { access: 'owner' },
        loadComponent: () => import('./stores').then((m) => m.Settings),
      },
    ],
  },
];
