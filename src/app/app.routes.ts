import { requireAccess } from './core/auth/access';
import type { Mode } from './features/auth/auth-facade';
import type { Route, Routes } from '@angular/router';

function authPage(mode: Exclude<Mode, 'challenge'>, title: string): Route {
  return {
    path: mode,
    title: title + ' · Ecom',
    data: { mode },
    loadComponent: () => import('./features/auth/auth-page').then((m) => m.AuthPage),
  };
}
const catalog = () => import('./features/catalog/catalog-page').then((m) => m.CatalogPage);
export const routes: Routes = [
  { path: '', pathMatch: 'full', title: 'Ecom · Home', loadComponent: catalog },
  { path: 'products', title: 'Shop all · Ecom', loadComponent: catalog },
  { path: 'products/:id', title: 'Product · Ecom', loadComponent: catalog },
  { path: 'stores/:storeId', title: 'Store · Ecom', loadComponent: catalog },
  {
    path: 'status',
    title: 'System status · Ecom',
    loadComponent: () => import('./features/status/status-page').then((m) => m.StatusPage),
  },
  ...[
    {
      path: 'cart',
      title: 'Shopping bag',
      loadComponent: () => import('./features/cart/cart-page').then((m) => m.CartPage),
    },
    {
      path: 'checkout',
      title: 'Checkout',
      loadComponent: () => import('./features/checkout/checkout-page').then((m) => m.CheckoutPage),
    },
    {
      path: 'payment/:id',
      title: 'Payment status',
      loadComponent: () => import('./features/checkout/payment-page').then((m) => m.PaymentPage),
    },
  ].map((route) => ({ ...route, title: route.title + ' · Ecom', canActivate: [requireAccess()] })),
  authPage('login', 'Sign in'),
  authPage('register', 'Create account'),
  authPage('forgot-password', 'Forgot password'),
  authPage('reset-password', 'Reset password'),
  authPage('verify-email', 'Verify email'),
  authPage('resend-verification', 'Resend verification'),
  {
    path: 'panel',
    canActivate: [requireAccess()],
    loadChildren: () => import('./features/panel/panel.routes').then((m) => m.panelRoutes),
  },
  {
    path: 'account',
    title: 'My account · Ecom',
    canActivate: [requireAccess()],
    loadChildren: () => import('./features/account/account.routes').then((m) => m.accountRoutes),
  },
  {
    path: 'forbidden',
    title: 'Access denied · Ecom',
    loadComponent: () => import('./features/forbidden').then((m) => m.Forbidden),
  },
  {
    path: '**',
    title: 'Page not found · Ecom',
    loadComponent: () => import('./features/not-found').then((m) => m.NotFound),
  },
];
