import { Component, ChangeDetectionStrategy, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { rxResource } from '@angular/core/rxjs-interop';
import { timeout } from 'rxjs';
import { LoadStatus } from '../account/account-data';
import { StoreContext } from './panel';

function day(offset: number) {
  return new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
}
@Component({
  selector: 'app-dashboard',
  imports: [LoadStatus, CurrencyPipe, RouterLink, MatButtonModule],
  styleUrl: 'panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <h1>Dashboard</h1>
    <form class="panel" (submit)="$event.preventDefault(); apply(start.value, end.value)">
      <div class="row">
        <label
          >From (UTC)<input #start required type="date" [value]="range().start" max="9999-12-30"
        /></label>
        <label
          >Through (UTC)<input
            #end
            required
            type="date"
            [value]="range().end"
            [min]="start.value"
            max="9999-12-30"
        /></label>
        <button matButton="outlined">Apply dates</button>
      </div>
    </form>
    <app-load-state [source]="stats" />
    @if (stats.hasValue()) {
      @let value = stats.value().data;
      <div class="grid" animate.enter="enter">
        <section class="panel">
          <h2>Net sales</h2>
          <strong class="metric">{{ value.netSales / 100 | currency: 'INR' }}</strong><small
            >Confirmed through delivered</small
          >
        </section>
        <section class="panel">
          <h2>Orders placed</h2>
          <strong class="metric">{{ value.orders }}</strong><a routerLink="../orders"
            >Manage orders</a
          >
        </section>
        <section class="panel">
          <h2>Low stock now</h2>
          <strong class="metric">{{ value.lowStockCount }}</strong><a
            routerLink="../inventory"
            [queryParams]="{ low: 1 }"
            >Review low stock</a
          >
        </section>
      </div>
    }`,
})
export class Dashboard {
  private readonly store = inject(StoreContext);
  protected readonly range = signal({ start: day(-29), end: day(0) });
  protected readonly stats = rxResource({
    params: () => ({ ...this.range(), storeId: this.store.id() }),
    stream: ({ params: { start, end, storeId } }) =>
      this.store.api
        .dashboard({
          storeId,
          from: new Date(start).toISOString(),
          to: new Date(Date.parse(end) + 86400000).toISOString(),
        })
        .pipe(timeout(15000)),
  });
  protected apply(start: string, end: string) {
    this.range.set({ start, end });
  }
}
