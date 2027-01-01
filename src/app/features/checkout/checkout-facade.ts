import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { CheckoutService } from '../../core/generated/services/checkout.service';
import { AuthStore } from '../../core/auth/auth-store';
import type { PlaceOrder$Params } from '../../core/generated/fn/checkout/place-order';
import type { SaveAddress$Params } from '../../core/generated/fn/checkout/save-address';
import type {
  ListAddressesResponse,
  PlaceOrderResponse,
  PreviewCheckoutResponse,
} from '../../core/generated/models';
import { CartStore, failureMessage, result } from '../cart/cart-store';
import { Payments, Provider } from './payment-strategy';

type Address = ListAddressesResponse['data'][number];
type Quote = PreviewCheckoutResponse['data'];
type Attempt = {
  order: PlaceOrder$Params;
  provider: Provider;
  placement?: PlaceOrderResponse['data'];
};
@Injectable()
export class CheckoutFacade {
  private readonly destroy = inject(DestroyRef);
  private readonly api = inject(CheckoutService);
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly payments = inject(Payments);
  readonly cart = inject(CartStore);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly addresses = signal<Address[]>([]);
  readonly cursor = signal<string | null>(null);
  readonly selected = signal('');
  readonly quote = signal<Quote | null>(null);
  readonly step = signal<1 | 2 | 3>(1);
  private readonly key = 'ecom-checkout:' + this.auth.user()?.id;
  readonly attempt = signal<Attempt | null>(this.restore());
  private restore() {
    try {
      const saved = sessionStorage.getItem(this.key);
      return saved ? (JSON.parse(saved) as Attempt) : null;
    } catch {
      return null;
    }
  }
  private persist(attempt: Attempt | null) {
    this.attempt.set(attempt);
    try {
      if (attempt) sessionStorage.setItem(this.key, JSON.stringify(attempt));
      else sessionStorage.removeItem(this.key);
    } catch {
      /* Retain the retry key in memory when session storage is unavailable. */
    }
  }
  private async run(action: () => Promise<void>, fallback: string) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await action();
    } catch (error) {
      this.error.set(failureMessage(error, fallback));
    } finally {
      this.busy.set(false);
    }
  }
  start() {
    return this.run(async () => {
      if (this.attempt()) return;
      await this.cart.read();
      await this.loadAddresses();
    }, 'Could not load checkout. Please try again.');
  }
  private async loadAddresses(cursor?: string) {
    const page = await result(this.api.listAddresses({ limit: 10, cursor }));
    this.addresses.update((rows) => (cursor ? [...rows, ...page.data] : page.data));
    this.cursor.set(page.meta.nextCursor ?? null);
    if (!this.selected() && page.data.length) this.selected.set(page.data[0].id);
  }
  more() {
    return this.run(
      () => this.loadAddresses(this.cursor() ?? undefined),
      'Could not load more addresses.',
    );
  }
  save(body: SaveAddress$Params['body']) {
    return this.run(async () => {
      const clean = {
        ...body,
        line2: body.line2?.trim() || undefined,
        country: body.country.trim().toUpperCase(),
      };
      for (const key of ['recipient', 'phone', 'line1', 'city', 'region', 'postalCode'] as const)
        clean[key] = clean[key].trim();
      const { data } = await result(this.api.saveAddress({ body: clean }));
      this.addresses.update((rows) => [data, ...rows]);
      this.selected.set(data.id);
    }, 'Could not save this address. Check the fields and try again.');
  }
  review() {
    return this.run(async () => {
      const { data } = await result(
        this.api.previewCheckout({
          body: { addressId: this.selected(), shippingOption: 'STANDARD' },
        }),
      );
      this.quote.set(data);
      this.step.set(2);
    }, 'Could not quote delivery. Check your bag and try again.');
  }
  go(step: 1 | 2 | 3) {
    this.step.set(step);
    this.error.set('');
  }
  place() {
    const quote = this.quote(),
      provider = quote?.providers[0];
    if (!this.attempt() && (!quote || !provider)) return;
    return this.run(async () => {
      let attempt = this.attempt();
      if (!attempt && quote && provider) {
        attempt = {
          provider,
          order: {
            'Idempotency-Key': crypto.randomUUID(),
            body: {
              addressId: this.selected(),
              shippingOption: quote.shippingOption,
              version: quote.version,
              fingerprint: quote.fingerprint,
            },
          },
        };
        this.persist(attempt);
      }
      if (!attempt) return;
      let placement = attempt.placement;
      if (!placement) {
        try {
          placement = (await result(this.api.placeOrder(attempt.order))).data;
          attempt = { ...attempt, placement };
          this.persist(attempt);
        } catch (error) {
          if (error instanceof HttpErrorResponse && [400, 404, 409, 422].includes(error.status)) {
            this.persist(null);
            this.go(1);
          }
          throw error;
        }
      }
      const { checkoutId } = placement;
      let payment;
      try {
        payment = await this.payments.start(attempt.provider, checkoutId);
      } catch (error) {
        if (
          error instanceof HttpErrorResponse &&
          error.error?.error?.code === 'CHECKOUT_UNAVAILABLE'
        ) {
          this.persist(null);
          await this.cart.read();
          await this.loadAddresses();
        }
        throw error;
      }
      await this.cart.read();
      if (
        !this.destroy.destroyed &&
        (await this.router.navigate(['/payment', payment.data.paymentId], { replaceUrl: true }))
      )
        this.persist(null);
    }, 'Could not complete checkout. Retry to resume this order.');
  }
}
