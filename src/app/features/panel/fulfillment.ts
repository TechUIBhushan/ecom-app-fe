import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe, TitleCasePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { timeout, type Observable } from 'rxjs';
import type { StoreOrders$Params } from '../../core/generated/fn/panel/store-orders';
import { OrderSummary } from '../account/order-summary';
import { AccountActions, ActionStatus, LoadStatus, Pager, paged } from '../account/account-data';
import { StoreContext } from './panel';

@Component({
  selector: 'app-store-orders',
  imports: [CurrencyPipe, DatePipe, TitleCasePipe, RouterLink, MatButtonModule, LoadStatus, Pager],
  styleUrl: 'panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <div class="row between">
      <h1>Store orders</h1>
      <button matButton="outlined" (click)="feed.data.reload()">Refresh orders</button>
    </div>
    <div class="row">
      <label
        >Status<select #status (change)="filter(status.value)">
          <option value="">All statuses</option>
          @for (value of statuses; track value) {
            <option [value]="value">{{ value | titlecase }}</option>
          }
        </select></label
      >
      <label
        >Sort by<select #sort (change)="oldest.set(sort.value === 'oldest'); feed.reset()">
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
        </select></label
      >
    </div>
    <app-load-state [source]="feed.data" />
    @if (feed.data.hasValue()) {
      @for (item of feed.data.value().data; track item.id) {
        <article class="panel">
          <div class="row between">
            <h2>
              <a [routerLink]="[item.id]">Order {{ item.id }}</a>
            </h2>
            <span class="pill">{{ item.status | titlecase }}</span>
          </div>
          <time>{{ item.createdAt | date: 'medium' }}</time>
          <div class="row between">
            <span>{{ item.address.recipient }} · {{ item.address.city }}</span
            ><strong>{{ item.total / 100 | currency: item.currency }}</strong>
          </div>
        </article>
      } @empty {
        <p>No orders match this view.</p>
      }
    }
    <app-pager [feed]="feed" />`,
})
export class StoreOrders {
  private readonly store = inject(StoreContext);
  protected readonly statuses: NonNullable<StoreOrders$Params['status']>[] = [
    'PENDING',
    'CONFIRMED',
    'PACKED',
    'SHIPPED',
    'DELIVERED',
    'CANCELLED',
    'RETURNED',
  ];
  private readonly status = signal<StoreOrders$Params['status']>(undefined);
  protected readonly oldest = signal(false);
  protected readonly feed = paged((p) =>
    this.store.api.storeOrders({
      ...p,
      storeId: this.store.id(),
      status: this.status(),
      sort: this.oldest() ? 'createdAt' : '-createdAt',
    }),
  );
  protected filter(value: string) {
    this.status.set(this.statuses.find((s) => s === value));
    this.feed.reset();
  }
}

@Component({
  selector: 'app-fulfillment',
  imports: [
    DatePipe,
    TitleCasePipe,
    RouterLink,
    OrderSummary,
    MatButtonModule,
    ActionStatus,
    LoadStatus,
  ],
  providers: [AccountActions],
  styleUrl: 'panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <a routerLink="..">Store orders</a>
    <div class="row between">
      <h1>Order fulfillment</h1>
      <button matButton="outlined" (click)="order.reload()">Refresh order</button>
    </div>
    <app-load-state [source]="order" />
    @if (order.hasValue()) {
      @let item = order.value().data;
      <section class="panel">
        <h2>Shipping</h2>
        @if (item.shipment; as shipment) {
          <p>{{ shipment.provider }} · {{ shipment.tracking }}</p>
          <p>
            {{ shipment.status.replace('_', ' ') | titlecase }} ·
            {{ shipment.eventAt | date: 'medium' }}
          </p>
          @if (store.writable() && shipment.status !== 'DELIVERED') {
            <div class="row">
              @if (shipment.status === 'SHIPPED') {
                <button
                  matButton="outlined"
                  [disabled]="actions.busy()"
                  (click)="advance(shipment.id, 'IN_TRANSIT')"
                >
                  Mark in transit
                </button>
              }
              <button
                matButton="filled"
                [disabled]="actions.busy()"
                (click)="advance(shipment.id, 'DELIVERED')"
              >
                Mark delivered
              </button>
            </div>
          }
        } @else if (store.writable() && item.status === 'CONFIRMED') {
          <div>
            <button matButton="filled" [disabled]="actions.busy()" (click)="pack(item.id)">
              Mark packed
            </button>
          </div>
        } @else if (store.writable() && item.status === 'PACKED') {
          <form
            (submit)="$event.preventDefault(); dispatch(item.id, provider.value, tracking.value)"
          >
            <div class="grid">
              <label>Carrier<input required #provider maxlength="120" pattern=".*\\S.*" /></label>
              <label
                >Tracking number<input required #tracking maxlength="120" pattern=".*\\S.*"
              /></label>
            </div>
            <small>Dispatch removes reserved units from inventory.</small>
            <div>
              <button matButton="filled" [disabled]="actions.busy()">Dispatch order</button>
            </div>
          </form>
        } @else {
          <p>{{ item.status | titlecase }}</p>
        }
        <app-action-status />
      </section>
      <app-order-summary [order]="item" />
      <section class="panel">
        <h2>Warehouse allocation</h2>
        @for (line of item.lines; track $index) {
          <div>
            <strong>{{ line.quantity }} × {{ line.sku }}</strong>
            <p>Warehouse {{ line.warehouse }}</p>
          </div>
        }
      </section>
    }`,
})
export class Fulfillment {
  protected readonly store = inject(StoreContext);
  protected readonly actions = inject(AccountActions);
  private readonly route = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });
  protected readonly order = rxResource({
    params: () => ({ storeId: this.store.id(), id: this.route().get('id')! }),
    stream: ({ params }) => this.store.api.storeOrder(params).pipe(timeout(15000)),
  });
  private async update(request: Observable<unknown>, message: string) {
    if (await this.actions.run(request, message)) this.order.reload();
  }
  protected pack(id: string) {
    return this.update(
      this.store.api.packOrder({ storeId: this.store.id(), id, body: { status: 'PACKED' } }),
      'Order packed.',
    );
  }
  protected dispatch(id: string, provider: string, tracking: string) {
    if (confirm('Dispatch this shipment and deduct the reserved stock?'))
      void this.update(
        this.store.api.dispatchOrder({
          storeId: this.store.id(),
          id,
          body: { provider, tracking },
        }),
        'Shipment created.',
      );
  }
  protected advance(id: string, status: 'IN_TRANSIT' | 'DELIVERED') {
    if (status === 'DELIVERED' && !confirm('Confirm that this order was delivered?')) return;
    void this.update(
      this.store.api.editShipment({ id, storeId: this.store.id(), body: { status } }),
      'Shipment updated.',
    );
  }
}
