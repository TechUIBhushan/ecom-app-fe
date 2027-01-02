import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  ...['cart', 'checkout', 'payment/:id'].map((path) => ({
    path,
    renderMode: RenderMode.Client as const,
  })),
  { path: 'account/**', renderMode: RenderMode.Client },
  { path: 'panel/**', renderMode: RenderMode.Client },
  {
    path: '**',
    renderMode: RenderMode.Server,
  },
];
