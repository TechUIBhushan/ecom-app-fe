import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import {
  catchError,
  exhaustMap,
  filter,
  merge,
  of,
  Subject,
  switchMap,
  timeout,
  timer,
} from 'rxjs';
import { PaymentSuccessAnimation } from './payment-success-animation';
import { CheckoutService } from '../../core/generated/services/checkout.service';
import type { ReadPaymentResponse } from '../../core/generated/models';

type Payment = ReadPaymentResponse['data'];
@Component({
  selector: 'app-payment-page',
  imports: [CurrencyPipe, DatePipe, RouterLink, MatButtonModule, PaymentSuccessAnimation],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: '../cart/commerce.scss',
  template: `
    <section class="panel stack">
      <h1>Payment status</h1>
      <div role="status" aria-live="polite">
        @if (payment(); as data) {
          @if (data.status === 'CAPTURED' && data.checkoutStatus === 'PAID') {
            <h2>Payment received</h2>
            @defer (on idle) {
              <app-payment-success-animation />
            }
            <p>Your order is confirmed.</p>
          } @else if (data.status === 'CAPTURED' && data.checkoutStatus === 'CANCELLED') {
            <h2>Order expired</h2>
            <p>
              The payment arrived after the order expired. A refund applies to the cancelled order.
            </p>
          } @else if (data.status === 'FAILED') {
            <h2>Payment failed</h2>
            <p>Your order was cancelled and the stock reservation was released.</p>
          } @else if (data.checkoutStatus === 'CANCELLED') {
            <h2>Order expired</h2>
            <p>Your order was cancelled and the stock reservation was released.</p>
          } @else {
            <h2>Awaiting payment confirmation</h2>
            <p>
              Reserved until {{ data.expiresAt | date: 'short' }}. This page updates automatically.
            </p>
          }
        } @else if (!failed()) {
          <p>Loading payment details…</p>
        }
      </div>
      @if (failed()) {
        <p class="alert" role="alert">Could not load payment status.</p>
      }
      @if (payment(); as data) {
        <dl>
          <dt>Amount</dt>
          <dd>{{ data.amount / 100 | currency: data.currency }}</dd>
          <dt>Payment reference</dt>
          <dd id="merchant-ref">{{ data.merchantRef }}</dd>
          @if (data.refunded) {
            <dt>Refunded</dt>
            <dd>{{ data.refunded / 100 | currency: data.currency }}</dd>
          }
        </dl>
      }
      <div class="actions">
        @if (failed() || waiting()) {
          <button matButton="outlined" (click)="refresh.next()">Refresh status</button>
        }
        <a matButton="outlined" routerLink="/account/orders">View orders</a>
        <a matButton="filled" routerLink="/products">Continue shopping</a>
      </div>
    </section>
  `,
})
export class PaymentPage {
  private readonly api = inject(CheckoutService);
  private readonly route = inject(ActivatedRoute);
  protected readonly payment = signal<Payment | null>(null);
  protected readonly failed = signal(false);
  protected readonly refresh = new Subject<void>();
  protected readonly waiting = computed(
    () => this.payment()?.checkoutStatus !== 'CANCELLED' && this.payment()?.status === 'INITIATED',
  );
  constructor() {
    this.route.paramMap
      .pipe(
        switchMap((params) => {
          this.payment.set(null);
          this.failed.set(false);
          return merge(timer(0, 4000), this.refresh).pipe(
            filter(() => !this.payment() || this.waiting() || this.failed()),
            exhaustMap(() =>
              this.api.readPayment({ id: params.get('id') ?? '' }).pipe(
                timeout(10000),
                catchError(() => of(null)),
              ),
            ),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((response) => {
        this.failed.set(!response);
        if (response) this.payment.set(response.data);
      });
  }
}
