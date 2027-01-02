import { Component, ChangeDetectionStrategy, inject, input, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { AccountActions, ActionStatus, LoadStatus, Pager, paged } from '../account/account-data';
import { StoreContext } from './panel';
import type { BalancesResponse } from '../../core/generated/models';
import { warehouseOptions, StockForm } from './stock-form';

type Balance = BalancesResponse['data'][number];

@Component({
  selector: 'app-movements',
  imports: [DatePipe, LoadStatus, Pager],
  styleUrl: 'panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <h2>Stock movements</h2>
    <app-load-state [source]="feed.data" />
    @if (feed.data.hasValue()) {
      @for (entry of feed.data.value().data; track entry.id) {
        <article class="panel">
          <div class="row between">
            <strong>{{ entry.kind }}</strong><time>{{ entry.createdAt | date: 'medium' }}</time>
          </div>
          <p>{{ entry.reason }}</p>
          <small>Variant {{ entry.variant }} · Warehouse {{ entry.warehouse }}</small>
          <dl>
            <dt>Available change</dt>
            <dd>{{ entry.availableDelta }}</dd>
            <dt>Reserved change</dt>
            <dd>{{ entry.reservedDelta }}</dd>
            <dt>Inspection change</dt>
            <dd>{{ entry.inspectionDelta }}</dd>
          </dl>
        </article>
      } @empty {
        <p>No stock movements yet.</p>
      }
    }
    <app-pager [feed]="feed" />`,
})
class Movements {
  readonly warehouse = input<string>();
  private readonly store = inject(StoreContext);
  protected readonly feed = paged((p) =>
    this.store.api.movements({ ...p, storeId: this.store.id(), warehouseId: this.warehouse() }),
  );
}

@Component({
  selector: 'app-inventory',
  imports: [MatButtonModule, LoadStatus, ActionStatus, Pager, Movements, StockForm, RouterLink],
  providers: [AccountActions],
  styleUrl: 'panel.scss',
  templateUrl: 'inventory.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Inventory {
  protected readonly store = inject(StoreContext);
  protected readonly locations = warehouseOptions();
  protected readonly actions = inject(AccountActions);
  protected readonly low = signal(inject(ActivatedRoute).snapshot.queryParamMap.has('low'));
  protected readonly history = signal(false);
  protected readonly warehouse = signal<string | undefined>(undefined);
  protected readonly adjusting = signal('');
  protected readonly feed = paged((p) => {
    const params = { ...p, storeId: this.store.id(), warehouseId: this.warehouse() };
    return this.low() ? this.store.api.lowStock(params) : this.store.api.balances(params);
  });
  protected filter(id: string | undefined, low: boolean) {
    this.warehouse.set(id || undefined);
    this.low.set(low);
    this.adjusting.set('');
    this.feed.reset();
  }
  protected async threshold(item: Balance, threshold: number) {
    if (
      await this.actions.run(
        this.store.api.setThreshold({
          storeId: this.store.id(),
          variantId: item.variant,
          body: { warehouseId: item.warehouse, threshold },
        }),
        'Reorder point updated.',
      )
    )
      this.feed.data.reload();
  }
  protected async transfer(
    item: Balance,
    toWarehouseId: string,
    quantity: number,
    form: HTMLFormElement,
  ) {
    if (
      await this.actions.run(
        this.store.api.transferStock({
          storeId: this.store.id(),
          body: {
            fromWarehouseId: item.warehouse,
            toWarehouseId,
            variantId: item.variant,
            quantity,
          },
        }),
        'Transfer complete.',
      )
    ) {
      form.reset();
      this.feed.data.reload();
    }
  }
}
