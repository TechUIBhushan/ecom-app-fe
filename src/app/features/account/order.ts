import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { DatePipe, TitleCasePipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { form, FormField, pattern, required, maxLength } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { timeout } from 'rxjs';
import { CustomerService } from '../../core/generated/services/customer.service';
import type { GetOrderResponse } from '../../core/generated/models';
import { CartStore } from '../cart/cart-store';
import { AccountActions, ActionStatus, LoadStatus } from './account-data';
import { OrderSummary } from './order-summary';

@Component({
  selector: 'app-order',
  imports: [
    MatButtonModule,
    FormField,
    RouterLink,
    DatePipe,
    TitleCasePipe,
    OrderSummary,
    LoadStatus,
    ActionStatus,
  ],
  providers: [AccountActions],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: 'account.scss',
  templateUrl: 'order.html',
})
export class Order {
  private readonly api = inject(CustomerService);
  private readonly destroy = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly params = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });
  protected readonly cart = inject(CartStore);
  protected readonly actions = inject(AccountActions);
  protected readonly order = rxResource({
    params: () => this.params().get('id') ?? undefined,
    stream: ({ params: id }) => this.api.getOrder({ id }).pipe(timeout(15000)),
  });
  protected readonly tracking = rxResource({
    params: () => {
      if (!this.order.hasValue()) return undefined;
      const item = this.order.value().data;
      return ['SHIPPED', 'DELIVERED', 'RETURNED'].includes(item.status) ? item : undefined;
    },
    stream: ({ params }) => this.api.getTracking({ id: params.id }).pipe(timeout(15000)),
  });
  private readonly draft = signal({ reason: '' });
  protected readonly editor = form(this.draft, (path) => {
    required(path.reason);
    pattern(path.reason, /\S/);
    maxLength(path.reason, () =>
      this.order.hasValue() && this.order.value().data.canReturn ? 500 : 200,
    );
  });
  protected readonly reorderFailed = signal(false);
  private cancellation?: { id: string; reason: string; key: string };
  protected async submit(item: GetOrderResponse['data']) {
    const field = this.editor.reason();
    if (field.invalid()) {
      field.markAsTouched();
      field.focusBoundControl();
      return;
    }
    const reason = field.value().trim();
    const id = item.id;
    if (item.canReturn) {
      if (
        await this.actions.run(
          this.api.requestReturn({ id, body: { reason } }),
          'Return requested.',
        )
      )
        await this.router.navigateByUrl('/account/returns');
      return;
    }
    if (this.cancellation?.id !== id || this.cancellation.reason !== reason)
      this.cancellation = { id, reason, key: crypto.randomUUID() };
    if (
      await this.actions.run(
        this.api.cancelOrder({ id, body: { reason }, 'Idempotency-Key': this.cancellation.key }),
        item.status === 'PENDING' ? 'Checkout cancelled.' : 'Order cancelled. Refund pending.',
      )
    )
      this.order.reload();
  }
  protected async reorder(id: string) {
    this.reorderFailed.set(false);
    if ((await this.cart.reorder(id)) && !this.destroy.destroyed)
      await this.router.navigateByUrl('/cart');
    else this.reorderFailed.set(true);
  }
}
