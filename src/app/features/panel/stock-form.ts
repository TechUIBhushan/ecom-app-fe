import { Component, ChangeDetectionStrategy, inject, input, output } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { StoreContext } from './panel';
import { options } from './options';
import { AccountActions, ActionStatus, LoadStatus } from '../account/account-data';

export function warehouseOptions() {
  const store = inject(StoreContext);
  return rxResource({
    params: () => store.id(),
    stream: ({ params: storeId }) => options((p) => store.api.warehouses({ ...p, storeId })),
  });
}

@Component({
  selector: 'app-stock-form',
  styleUrl: 'panel.scss',
  providers: [AccountActions],
  imports: [MatButtonModule, RouterLink, LoadStatus, ActionStatus],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <app-load-state [source]="locations" />
    @if (locations.hasValue()) {
      @if (locations.value().length) {
        <form
          #stock
          (submit)="
            $event.preventDefault();
            adjust(stock, warehouse, amount.valueAsNumber, reason.value, mode.value)
          "
        >
          <div class="grid">
            <label
              >Warehouse<select #warehouse required [disabled]="!!warehouseId()">
                <option value="">Choose warehouse</option>
                @for (location of locations.value(); track location.id) {
                  <option [value]="location.id" [selected]="warehouseId() === location.id">
                    {{ location.name }}
                  </option>
                }
              </select></label
            >
            <label
              >Action<select #mode>
                <option value="add">Receive stock</option>
                <option value="remove">Remove stock</option>
                @if (inspection() > 0) {
                  <option value="approve">Approve inspected units</option>
                  <option value="discard">Discard inspected units</option>
                }
              </select></label
            >
            <label
              >Units<input #amount type="number" required min="1" max="9007199254740991"
            /></label>
          </div>
          <label>Reason<input #reason required maxlength="300" pattern=".*\\S.*" /></label>
          <div><button matButton="filled" [disabled]="actions.busy()">Save adjustment</button></div>
        </form>
      } @else {
        <a [routerLink]="['/panel', store.id(), 'warehouses']">Add a warehouse first</a>
      }
    }
    <app-action-status />`,
})
export class StockForm {
  readonly variantId = input.required<string>();
  readonly warehouseId = input<string>();
  readonly inspection = input(0);
  readonly changed = output<void>();
  protected readonly store = inject(StoreContext);
  protected readonly locations = warehouseOptions();
  protected readonly actions = inject(AccountActions);
  protected async adjust(
    form: HTMLFormElement,
    warehouse: HTMLSelectElement,
    quantity: number,
    reason: string,
    mode: string,
  ) {
    const delta = mode === 'remove' || mode === 'discard' ? -quantity : quantity;
    const request = this.store.api.adjustStock({
      storeId: this.store.id(),
      body: {
        warehouseId: this.warehouseId() ?? warehouse.value,
        variantId: this.variantId(),
        reason,
        delta,
        source: mode === 'approve' || mode === 'discard' ? 'inspection' : 'available',
      },
    });
    if (await this.actions.run(request, 'Stock adjusted.')) {
      // A native reset would clear the fixed warehouse on an inventory balance.
      const location = this.warehouseId();
      form.reset();
      if (location) warehouse.value = location;
      this.changed.emit();
    }
  }
}
