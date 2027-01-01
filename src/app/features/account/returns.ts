import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { DatePipe, TitleCasePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { timeout } from 'rxjs';
import { CustomerService } from '../../core/generated/services/customer.service';
import { LoadStatus, paged, Pager } from './account-data';

@Component({
  selector: 'app-returns',
  imports: [MatButtonModule, RouterLink, DatePipe, TitleCasePipe, LoadStatus, Pager],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: 'account.scss',
  template: ` <h1>Returns</h1>
    <app-load-state [source]="feed.data" />
    @if (feed.data.hasValue()) {
      @for (item of feed.data.value().data; track item.id) {
        <article class="panel" animate.enter="enter">
          <div class="row between">
            <time [attr.datetime]="item.createdAt">{{ item.createdAt | date: 'mediumDate' }}</time>
            <span class="pill">{{ item.status | titlecase }}</span>
          </div>
          <h2>
            <a [routerLink]="['/account/orders', item.order]">Order {{ item.order }}</a>
          </h2>
          <p>{{ item.reason }}</p>
          <div>
            <button
              matButton="outlined"
              [attr.aria-expanded]="selected() === item.id"
              (click)="selected.set(selected() === item.id ? undefined : item.id)"
            >
              Refund details
            </button>
          </div>
          @if (selected() === item.id) {
            <app-load-state [source]="detail" />
            @if (detail.hasValue()) {
              <p>Refund · {{ detail.value().data.refundStatus.replace('_', ' ') | titlecase }}</p>
            }
          }
        </article>
      } @empty {
        <div class="panel">
          <p>No returns yet. You can request a return from a delivered order.</p>
          <a routerLink="/account/orders">View orders</a>
        </div>
      }
    }
    <app-pager [feed]="feed" />`,
})
export class Returns {
  private readonly api = inject(CustomerService);
  protected readonly feed = paged((params) => this.api.getReturns(params));
  protected readonly selected = signal<string | undefined>(undefined);
  protected readonly detail = rxResource({
    params: this.selected,
    stream: ({ params: id }) => this.api.getReturn({ id }).pipe(timeout(15000)),
  });
}
