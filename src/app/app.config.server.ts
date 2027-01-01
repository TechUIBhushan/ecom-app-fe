import { provideApiConfiguration } from './core/generated/api-configuration';
import {
  ApplicationConfig,
  CSP_NONCE,
  DOCUMENT,
  inject,
  mergeApplicationConfig,
  RESPONSE_INIT,
} from '@angular/core';
import { provideServerRendering, withRoutes } from '@angular/ssr';
import { randomBytes } from 'node:crypto';
import { appConfig } from './app.config';
import { serverRoutes } from './app.routes.server';

function requestNonce() {
  const nonce = randomBytes(18).toString('base64');
  const response = inject(RESPONSE_INIT);
  if (response) {
    const headers = new Headers(response.headers);
    headers.set(
      'Content-Security-Policy',
      `default-src 'self'; script-src 'self' 'nonce-${nonce}'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'`,
    );
    response.headers = headers;
  }
  // Angular generates the replay initializer with CSP_NONCE, but the dispatch script is static.
  inject(DOCUMENT).getElementById('ng-event-dispatch-contract')?.setAttribute('nonce', nonce);
  return nonce;
}

const serverConfig: ApplicationConfig = {
  providers: [
    provideApiConfiguration(process.env['API_URL'] ?? 'http://localhost:3000/api/v1'),
    provideServerRendering(withRoutes(serverRoutes)),
    { provide: CSP_NONCE, useFactory: requestNonce },
  ],
};
export const config = mergeApplicationConfig(appConfig, serverConfig);
