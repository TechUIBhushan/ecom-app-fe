import { inject, makeStateKey, RESPONSE_INIT, TransferState } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { patchState, signalStore, withMethods, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import {
  catchError,
  EMPTY,
  expand,
  forkJoin,
  map,
  Observable,
  of,
  reduce,
  switchMap,
  tap,
  timeout,
} from 'rxjs';
import { CatalogService } from '../../core/generated/services/catalog.service';
import type { GetProducts$Params } from '../../core/generated/fn/catalog/get-products';
import type { ProductsResponse, StoresResponse } from '../../core/generated/models';

export type Product = ProductsResponse['data'][number];
type Store = StoresResponse['data'][number];
type Choice = { id: string; name: string };
type Page<T> = { data: T[]; meta: { nextCursor?: string | null } };
function options<T>(read: (cursor?: string) => Observable<Page<T>>) {
  return read().pipe(
    expand((page) => (page.meta.nextCursor ? read(page.meta.nextCursor) : EMPTY)),
    reduce((all, page) => all.concat(page.data), [] as T[]),
  );
}
interface Catalog {
  product?: Product;
  shop?: Store;
  items: Product[];
  stores: Store[];
  categories: Choice[];
  brands: Choice[];
  next?: string | null;
}
export const CatalogStore = signalStore(
  withState({
    data: null as Catalog | null,
    loading: true,
    error: '',
    filters: {} as GetProducts$Params,
  }),
  withMethods((state) => {
    const api = inject(CatalogService);
    const route = inject(ActivatedRoute);
    const router = inject(Router);
    const transfer = inject(TransferState);
    const response = inject(RESPONSE_INIT);
    const home = route.snapshot.routeConfig?.path === '';
    function read(filters: GetProducts$Params, id?: string): Observable<Catalog> {
      if (id)
        return api.getProductsById({ id }).pipe(
          switchMap(({ data: product }) =>
            api.getStoresById({ storeId: product.store }).pipe(
              map(({ data: shop }) => ({
                product,
                shop,
                items: [],
                stores: [],
                categories: [],
                brands: [],
              })),
            ),
          ),
        );
      const storeId = route.snapshot.params['storeId'];
      return forkJoin({
        page: api.getProducts({ ...filters, limit: home ? 4 : 8 }),
        shop: storeId
          ? api.getStoresById({ storeId }).pipe(map((result) => result.data))
          : of(undefined),
        stores: storeId
          ? of([] as Store[])
          : options((cursor) => api.getStores({ cursor, limit: 100 })),
        categories: home
          ? of([] as Choice[])
          : options((cursor) => api.getCategories({ cursor, limit: 100 })),
        brands: home
          ? of([] as Choice[])
          : options((cursor) => api.getBrands({ cursor, limit: 100 })),
      }).pipe(
        map(({ page, shop, stores, categories, brands }) => ({
          items: page.data,
          next: page.meta.nextCursor,
          shop,
          stores,
          categories,
          brands,
        })),
      );
    }
    const load = rxMethod<void>(
      switchMap(() => {
        const { params, queryParamMap: q } = route.snapshot;
        const filters: GetProducts$Params = home
          ? {}
          : {
              q: q.get('q')?.trim() || undefined,
              storeId: params['storeId'] || q.get('storeId') || undefined,
              categoryId: q.get('categoryId') || undefined,
              brandId: q.get('brandId') || undefined,
              sort: (q.get('sort') as GetProducts$Params['sort']) || '-createdAt',
              cursor: q.get('cursor') || undefined,
            };
        patchState(state, { loading: true, filters, error: '', data: null });
        const key = makeStateKey<Catalog | null>(
          'catalog:' + (router.currentNavigation()?.finalUrl?.toString() ?? router.url),
        );
        const cached = transfer.get(key, null);
        transfer.remove(key);
        return (cached ? of(cached) : read(filters, params['id'])).pipe(
          timeout(10000),
          tap((data) => {
            if (response) transfer.set(key, data);
            patchState(state, { data, loading: false });
          }),
          catchError((error: unknown) => {
            const status = error instanceof HttpErrorResponse ? error.status : 0;
            const missing =
              status === 404 ||
              (status === 400 && !!(params['id'] || params['storeId']) && !filters.cursor);
            if (response)
              response.status = missing ? 404 : status === 400 || status === 422 ? 400 : 503;
            patchState(state, {
              loading: false,
              error: missing
                ? 'This item or store is unavailable.'
                : status === 400 || status === 422
                  ? 'Check your search or clear the filters.'
                  : 'Unable to load the catalog. Please try again.',
            });
            return EMPTY;
          }),
        );
      }),
    );
    return { home: () => home, load };
  }),
);
