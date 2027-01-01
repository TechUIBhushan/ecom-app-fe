import { CustomerService } from '../../core/generated/services/customer.service';
import { computed, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { firstValueFrom, Observable, timeout, switchMap, EMPTY } from 'rxjs';
import { CheckoutService } from '../../core/generated/services/checkout.service';
import type { ReadCartResponse } from '../../core/generated/models';
import { AuthStore } from '../../core/auth/auth-store';

export async function result<T>(request: Observable<T>) {
  return firstValueFrom(request.pipe(timeout(12000)));
}

export function failureMessage(error: unknown, fallback: string) {
  let body = error instanceof HttpErrorResponse ? error.error : null;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      body = null;
    }
  }
  switch (body?.error?.code) {
    case 'INELIGIBLE_COUPON':
      return 'That coupon is unavailable for this store or order.';
    case 'COUPON_UNAVAILABLE':
      return 'Your coupon expired or is unavailable. Remove it to continue.';
    case 'UNAVAILABLE_LINE':
      return 'An item in your bag is unavailable. Remove unavailable items to continue.';
    case 'INSUFFICIENT_STOCK':
      return 'There isn’t enough stock for this order. Update the quantities in your bag.';
    case 'EMPTY_CART':
      return 'Your bag is empty.';
    case 'STALE_PREVIEW':
      return 'The bag or shipping details changed. Review a new total before placing your order.';
    case 'ADDRESS_NOT_FOUND':
      return 'This shipping address is unavailable. Choose or add another address.';
    case 'PROVIDER_DISABLED':
      return 'Payments are unavailable. Please try again later.';
    case 'CHECKOUT_UNAVAILABLE':
      return 'Your checkout expired. Add your items again to place a new order.';
  }
  return error instanceof HttpErrorResponse && error.status === 401
    ? 'Your session expired. Sign in to continue.'
    : fallback;
}

type Cart = ReadCartResponse['data'];
export const CartStore = signalStore(
  { providedIn: 'root' },
  withState({
    cart: null as Cart | null,
    owner: '',
    busy: false,
    error: '',
    notice: '',
    unavailable: [] as string[],
    couponUnavailable: false,
  }),
  withComputed((state, auth = inject(AuthStore)) => {
    const current = computed(() => state.owner() === auth.user()?.id);
    return {
      bag: computed(() => (current() ? state.cart() : null)),
      message: computed(() => (current() ? state.error() : '')),
      feedback: computed(() => (current() ? state.notice() : '')),
      missing: computed(() => (current() ? state.unavailable() : [])),
      expiredCoupon: computed(() => current() && state.couponUnavailable()),
      count: computed(() =>
        current() ? (state.cart()?.items.reduce((sum, row) => sum + row.quantity, 0) ?? 0) : 0,
      ),
    };
  }),
  withMethods((state, api = inject(CheckoutService), auth = inject(AuthStore)) => {
    const customer = inject(CustomerService);
    async function run(action: () => Observable<ReadCartResponse | void>, notice = '') {
      const owner = auth.user()?.id;
      const sessionId = auth.session()?.sessionId;
      if (!owner || state.busy()) return false;
      patchState(state, {
        busy: true,
        owner,
        error: '',
        notice: '',
        unavailable: [],
        couponUnavailable: false,
        ...(state.owner() === owner ? {} : { cart: null }),
      });
      try {
        const response = await result(action());
        if (auth.session()?.sessionId !== sessionId) return false;
        const data = response?.data ?? (await result(api.readCart())).data;
        if (auth.session()?.sessionId !== sessionId) return false;
        patchState(state, { cart: data, notice });
        return true;
      } catch (error) {
        if (auth.session()?.sessionId === sessionId) {
          const problem = error instanceof HttpErrorResponse ? error.error?.error : undefined;
          patchState(state, {
            ...(problem?.code === 'UNAVAILABLE_LINE' || problem?.code === 'COUPON_UNAVAILABLE'
              ? { cart: null }
              : {}),
            error: failureMessage(error, 'Could not load or update your bag. Please try again.'),
            unavailable: problem?.code === 'UNAVAILABLE_LINE' ? (problem.fields ?? []) : [],
            couponUnavailable: problem?.code === 'COUPON_UNAVAILABLE',
          });
        }
        return false;
      } finally {
        patchState(state, { busy: false });
      }
    }
    return {
      reorder: (id: string) => {
        const sessionId = auth.session()?.sessionId;
        return run(
          () =>
            api
              .readCart()
              .pipe(
                switchMap(({ data }) =>
                  auth.session()?.sessionId === sessionId
                    ? customer.reorder({ id, body: { version: data.version } })
                    : EMPTY,
                ),
              ),
          'Order added to your bag.',
        );
      },
      read: () => run(() => api.readCart()),
      add: (variantId: string) =>
        run(() => api.addItem({ body: { variantId, quantity: 1 } }), 'Added to your bag.'),
      update: (itemId: string, quantity: number) =>
        run(() => api.updateItem({ itemId, body: { quantity } }), 'Quantity updated.'),
      remove: (itemId: string) => run(() => api.removeItem({ itemId }), 'Item removed.'),
      apply: (storeId: string, code: string) =>
        run(() => api.applyCoupon({ body: { storeId, code } }), 'Coupon applied.'),
      removeCoupon: () => run(() => api.removeCoupon(), 'Coupon removed.'),
    };
  }),
);
