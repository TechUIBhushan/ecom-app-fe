import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { CurrencyPipe, DatePipe, TitleCasePipe } from '@angular/common';
import { rxResource } from '@angular/core/rxjs-interop';
import { timeout } from 'rxjs';
import { CatalogService } from '../../core/generated/services/catalog.service';
import { RouterLink } from '@angular/router';
import type { GetOrdersResponse } from '../../core/generated/models';

@Component({
  selector: 'app-order-summary',
  imports: [CurrencyPipe, DatePipe, TitleCasePipe, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: 'account.scss',
  template: ` @let item = order();
    <section class="panel">
      <div class="row between">
        <h2>
          @if (shop.hasValue()) {
            <a [routerLink]="['/stores', item.store]">{{ shop.value().data.name }}</a>
          } @else {
            Order summary
          }
        </h2>
        <span class="pill">{{ item.status | titlecase }}</span>
      </div>
      <p class="muted">{{ item.createdAt | date: 'medium' }}</p>
      <small>Order {{ item.id }}<br />Store {{ item.store }}</small>
      @if (item.cancelReason) {
        <p>Cancellation reason · {{ item.cancelReason }}</p>
      }
      @for (line of item.lines; track $index) {
        <div class="item">
          <h3>
            <a [routerLink]="['/products', line.product]">{{ line.name }}</a>
          </h3>
          <small>{{ line.label }} · {{ line.sku }}</small>
          <div class="row between">
            <span>{{ line.quantity }} × {{ line.unitPrice / 100 | currency: item.currency }}</span>
            <strong>{{ (line.quantity * line.unitPrice) / 100 | currency: item.currency }}</strong>
          </div>
        </div>
      }
      <dl>
        <dt>Subtotal</dt>
        <dd>{{ item.subtotal / 100 | currency: item.currency }}</dd>
        @if (item.discount) {
          <dt>Discount {{ item.couponCode }}</dt>
          <dd>−{{ item.discount / 100 | currency: item.currency }}</dd>
        }
        <dt>Shipping</dt>
        <dd>{{ item.shipping / 100 | currency: item.currency }}</dd>
        <dt>Tax</dt>
        <dd>{{ item.tax / 100 | currency: item.currency }}</dd>
        <dt class="total">Total</dt>
        <dd class="total">{{ item.total / 100 | currency: item.currency }}</dd>
      </dl>
    </section>
    <section class="panel">
      <h2>Shipping address</h2>
      @let address = item.address;
      <p>
        {{ address.recipient }}<br />{{ address.line1 }} {{ address.line2 }}<br />{{
          address.city
        }}, {{ address.region }} {{ address.postalCode }} · {{ address.country }}<br />{{
          address.phone
        }}
      </p>
    </section>`,
})
export class OrderSummary {
  readonly order = input.required<GetOrdersResponse['data'][number]>();
  private readonly catalog = inject(CatalogService);
  protected readonly shop = rxResource({
    params: () => this.order().store,
    stream: ({ params: storeId }) => this.catalog.getStoresById({ storeId }).pipe(timeout(10000)),
  });
}
