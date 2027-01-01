import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe, TitleCasePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { CustomerService } from '../../core/generated/services/customer.service';
import type { GetOrders$Params } from '../../core/generated/fn/customer/get-orders';
import { LoadStatus, paged, Pager } from './account-data';

@Component({
  selector: 'app-orders',
  imports: [MatButtonModule, RouterLink, CurrencyPipe, DatePipe, TitleCasePipe, LoadStatus, Pager],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: 'account.scss',
  template: ` <h1>My orders</h1>
    <div class="row">
      <label
        >Status<select #status (change)="filter(status.value)">
          <option value="">All orders</option>
          @for (statusName of statuses; track statusName) {
            <option [value]="statusName">{{ statusName | titlecase }}</option>
          }
        </select></label
      >
      <label
        >Sort by<select #sort (change)="oldest.set(sort.value === 'createdAt'); feed.reset()">
          <option value="-createdAt">Newest first</option>
          <option value="createdAt">Oldest first</option>
        </select></label
      >
    </div>
    <app-load-state [source]="feed.data" />
    @if (feed.data.hasValue()) {
      @for (order of feed.data.value().data; track order.id) {
        <article class="panel" animate.enter="enter">
          <div class="row between">
            <time [attr.datetime]="order.createdAt">{{
              order.createdAt | date: 'mediumDate'
            }}</time>
            <span class="pill">{{ order.status | titlecase }}</span>
          </div>
          <h2>
            <a [routerLink]="[order.id]"
              >{{ order.lines[0].name }}
              @if (order.lines.length > 1) {
                + {{ order.lines.length - 1 }} more
              }
            </a>
          </h2>
          <small>Order {{ order.id }}</small>
          <div class="row between">
            <strong>{{ order.total / 100 | currency: order.currency }}</strong>
            <a matButton="outlined" [routerLink]="[order.id]">View order</a>
          </div>
        </article>
      } @empty {
        <div class="panel">
          <p>
            {{ state() ? 'No orders match that status.' : 'You haven’t placed any orders yet.' }}
          </p>
          <a routerLink="/products">Explore products</a>
        </div>
      }
    }
    <app-pager [feed]="feed" />`,
})
export class Orders {
  private readonly api = inject(CustomerService);
  protected readonly statuses: NonNullable<GetOrders$Params['status']>[] = [
    'PENDING',
    'CONFIRMED',
    'PACKED',
    'SHIPPED',
    'DELIVERED',
    'CANCELLED',
    'RETURNED',
  ];
  protected readonly state = signal<GetOrders$Params['status']>(undefined);
  protected readonly oldest = signal(false);
  protected readonly feed = paged((params) =>
    this.api.getOrders({
      ...params,
      status: this.state(),
      sort: this.oldest() ? 'createdAt' : '-createdAt',
    }),
  );
  protected filter(value: string) {
    this.state.set(this.statuses.find((entry) => entry === value));
    this.feed.reset();
  }
}
