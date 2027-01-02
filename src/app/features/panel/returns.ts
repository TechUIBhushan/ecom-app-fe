import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { DatePipe, TitleCasePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import type { StoreReturns$Params } from '../../core/generated/fn/panel/store-returns';
import { StoreContext } from './panel';
import { AccountActions, ActionStatus, LoadStatus, Pager, paged } from '../account/account-data';

@Component({
  selector: 'app-store-returns',
  imports: [DatePipe, TitleCasePipe, RouterLink, MatButtonModule, LoadStatus, Pager, ActionStatus],
  providers: [AccountActions],
  styleUrl: 'panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <div class="row between">
      <h1>Returns</h1>
      <button matButton="outlined" (click)="feed.data.reload()">Refresh returns</button>
    </div>
    <label
      >Status<select #status (change)="filter(status.value)">
        <option value="">All returns</option>
        @for (value of statuses; track value) {
          <option [value]="value">{{ value | titlecase }}</option>
        }
      </select></label
    >
    <app-action-status />
    <app-load-state [source]="feed.data" />
    @if (feed.data.hasValue()) {
      @for (item of feed.data.value().data; track item.id) {
        <article class="panel">
          <div class="row between">
            <h2>
              <a [routerLink]="['../orders', item.order]">Order {{ item.order }}</a>
            </h2>
            <span class="pill">{{ item.status | titlecase }}</span>
          </div>
          <time>{{ item.createdAt | date: 'medium' }}</time>
          <p>{{ item.reason }}</p>
          @if (item.status === 'RECEIVED') {
            <p>Refund · {{ item.refundStatus.replace('_', ' ') | titlecase }}</p>
          }
          @if (store.manage()) {
            <div class="row">
              @switch (item.status) {
                @case ('REQUESTED') {
                  <button
                    matButton="filled"
                    [disabled]="actions.busy()"
                    (click)="change(item.id, 'APPROVED')"
                  >
                    Approve return
                  </button>
                  <button
                    matButton="outlined"
                    class="danger"
                    [disabled]="actions.busy()"
                    (click)="change(item.id, 'REJECTED')"
                  >
                    Reject return
                  </button>
                }
                @case ('APPROVED') {
                  <button
                    matButton="filled"
                    [disabled]="actions.busy()"
                    (click)="change(item.id, 'RECEIVED')"
                  >
                    Receive for inspection
                  </button>
                }
                @case ('RECEIVED') {
                  @if (item.refundStatus === 'NOT_REQUESTED') {
                    <button
                      matButton="filled"
                      [disabled]="actions.busy()"
                      (click)="refund(item.id)"
                    >
                      Issue refund
                    </button>
                  }
                }
              }
            </div>
          }
        </article>
      } @empty {
        <p>No returns match this view.</p>
      }
    }
    <app-pager [feed]="feed" />`,
})
export class StoreReturns {
  protected readonly store = inject(StoreContext);
  protected readonly actions = inject(AccountActions);
  protected readonly statuses: NonNullable<StoreReturns$Params['status']>[] = [
    'REQUESTED',
    'APPROVED',
    'REJECTED',
    'RECEIVED',
  ];
  private readonly status = signal<StoreReturns$Params['status']>(undefined);
  protected readonly feed = paged((p) =>
    this.store.api.storeReturns({ ...p, storeId: this.store.id(), status: this.status() }),
  );
  private readonly keys = new Map<string, string>();
  protected filter(value: string) {
    this.status.set(this.statuses.find((s) => s === value));
    this.feed.reset();
  }
  protected async change(id: string, status: 'APPROVED' | 'REJECTED' | 'RECEIVED') {
    if (
      !confirm(
        status === 'RECEIVED'
          ? 'Receive all items into inspection stock?'
          : 'Mark this return as ' + status.toLowerCase() + '?',
      )
    )
      return;
    if (
      await this.actions.run(
        this.store.api.editReturn({ id, storeId: this.store.id(), body: { status } }),
        'Return updated.',
      )
    )
      this.feed.data.reload();
  }
  protected async refund(id: string) {
    if (!confirm('Issue a refund for the full order?')) return;
    const key = this.keys.get(id) ?? crypto.randomUUID();
    this.keys.set(id, key);
    if (
      await this.actions.run(
        this.store.api.refund({ id, storeId: this.store.id(), 'Idempotency-Key': key }),
        'Refund submitted.',
      )
    )
      this.feed.data.reload();
  }
}
