import { Injectable, inject } from '@angular/core';
import type { StartPayment$Params } from '../../core/generated/fn/checkout/start-payment';
import type { StartPaymentResponse } from '../../core/generated/models';
import { CheckoutService } from '../../core/generated/services/checkout.service';
import { result } from '../cart/cart-store';

export type Provider = StartPayment$Params['body']['provider'];
interface PaymentStrategy {
  start(checkoutId: string): Promise<StartPaymentResponse>;
}
@Injectable({ providedIn: 'root' })
export class Payments {
  private readonly api = inject(CheckoutService);
  private readonly strategies: Record<Provider, PaymentStrategy> = {
    local: {
      start: (checkoutId) =>
        result(
          this.api.startPayment({
            'Idempotency-Key': 'payment-' + checkoutId,
            body: { checkoutId, provider: 'local' },
          }),
        ),
    },
  };
  start(provider: Provider, checkoutId: string) {
    return this.strategies[provider].start(checkoutId);
  }
}
