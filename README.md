# ecom-app-fe

Angular 22 SSR storefront. The home page, /products, /products/:id and /stores/:storeId render live ecom-api data on the server and hydrate in the browser. Product search, filters, ordering and cursor pagination use the URL. System checks remain available at /status.

## Local development

Use Node.js 24.15+ on the 24.x line. Start ecom-api, its dependencies and its worker per the backend README. The readiness probe requires the worker heartbeat. Then run:

```sh
npm ci
npm start
```

Open http://localhost:4200. The development and production servers both forward /api/v1 to API_URL (default http://localhost:3000/api/v1). Set API_URL in the server environment to change the upstream. Direct cross-origin development requests require WEB_ORIGIN=http://localhost:4200 in ecom-api. The browser uses the same-origin proxy by default.

## Browser sessions

Use HTTPS or localhost for Secure cookies. Start at /register, then copy the verification code from Mailpit. Sign in at /login. The browser keeps access credentials in the NgRx store only. On reload the app uses the same-origin refresh endpoint with the X-XSRF-TOKEN header. The server rotates both cookies. Session restoration runs in the browser, and the protected /account page uses client rendering.

## API contract

Run `npm run generate` against the backend with the typed system, authentication, catalog, checkout, customer and store panel responses. OPENAPI_URL defaults to http://localhost:3000/openapi.json. The generator selects the operations consumed by the app and fails if a response schema is missing. Extend the selection alongside each feature and commit regenerated output. Keep API calls in repositories and presentation state in facades.

## Verification

```sh
npm run format:check
npm run lint
npm test
npm run build
npx playwright install chromium
npm run e2e
LIVE_API=1 ECOM_API_DIR=/path/to/ecom-api npm run e2e
```

Playwright starts the production server on port 4000. The first run isolates the browser from service availability using test-only responses. The second requires the live API, worker, Mailpit on port 8025 and an isolated database with the full storefront seed from ecom-api (SEED_CATALOG=true with OWNER_PASSWORD and CUSTOMER_PASSWORD). It registers a unique local test customer and exercises verification, login, refresh rotation, logout and password reset. The checkout test uses the backend’s local payment simulator. Enable it for the local API and worker with the same `LOCAL_PROVIDER_KEY`, and point `ECOM_API_DIR` at the built backend checkout. Set `PAYMENT_SIMULATOR_PORT` if the backend port differs from 3000. Export the seed’s `OWNER_PASSWORD` for Playwright to extend checkout through invoice viewing, cancellation, shipping, stock reduction, returns, reviews, notification updates and reorder. A second browser session uses the store panel to dispatch the order, update tracking and process a return. Export `CUSTOMER_PASSWORD` too to exercise store creation, stock transfers, media, coupons, staff permissions and store deletion. Run `npm run serve:ssr:ecom-app-fe` to serve the production build directly.

### Manual accessibility checklist

- At 320 CSS pixels and at 400% zoom, check text, focus rings and controls for clipping and horizontal scrolling.
- Tab from the address bar, activate the skip link, then use Shift+Tab to return to the header. Check focus after navigating from an unknown route.
- Use Space and Enter on theme and refresh controls. Confirm visible focus stays on refresh during the request.
- With NVDA or VoiceOver, navigate landmarks and headings, verify the toggle's pressed state and listen for status changes after retrying with the API offline and online.
- Check both themes, system reduced motion and forced colors. Verify service outcomes remain distinguishable without color.
