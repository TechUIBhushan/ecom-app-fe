import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
  viewChild,
  ElementRef,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { AddressForm, type AddressInput } from '../../shared/address-form';
import type { WarehousesResponse } from '../../core/generated/models';
import { StoreContext } from './panel';
import { AccountActions, ActionStatus, LoadStatus, Pager, paged } from '../account/account-data';
type Warehouse = WarehousesResponse['data'][number];

@Component({
  selector: 'app-warehouses',
  styleUrl: 'panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, AddressForm, LoadStatus, Pager, ActionStatus],
  providers: [AccountActions],
  template: ` <div class="row between">
      <h1>Warehouses</h1>
      @if (store.manage()) {
        <button matButton="filled" (click)="edit(null)">Add warehouse</button>
      }
    </div>
    @if (editing() !== undefined && store.manage()) {
      <section class="panel">
        <h2>{{ editing() ? 'Edit warehouse' : 'New warehouse' }}</h2>
        <label
          >Warehouse name<input
            #name
            required
            maxlength="120"
            [value]="editing()?.name ?? ''"
            [attr.aria-invalid]="nameError()"
            [attr.aria-describedby]="nameError() ? 'warehouse-error' : null"
        /></label>
        @if (nameError()) {
          <p id="warehouse-error" role="alert">Enter a warehouse name.</p>
        }
        <app-address-form
          [initial]="editing() ?? undefined"
          [busy]="actions.busy()"
          (saved)="save(name.value, $event)"
        />
        <div><button matButton (click)="editing.set(undefined)">Cancel</button></div>
      </section>
    }
    <app-action-status />
    <app-load-state [source]="feed.data" />
    @if (feed.data.hasValue()) {
      @for (item of feed.data.value().data; track item.id) {
        <article class="panel">
          <h2>{{ item.name }}</h2>
          <p>{{ item.recipient }} · {{ item.phone }}</p>
          <p>
            {{ item.line1 }} {{ item.line2 }}<br />{{ item.city }}, {{ item.region }}
            {{ item.postalCode }} · {{ item.country }}
          </p>
          @if (store.manage()) {
            <div class="row">
              <button matButton="outlined" (click)="edit(item)">Edit warehouse</button
              ><button matButton class="danger" [disabled]="actions.busy()" (click)="remove(item)">
                Delete warehouse
              </button>
            </div>
          }
        </article>
      } @empty {
        <p>No warehouses yet.</p>
      }
    }
    <app-pager [feed]="feed" />`,
})
export class Warehouses {
  protected readonly store = inject(StoreContext);
  protected readonly actions = inject(AccountActions);
  protected readonly editing = signal<Warehouse | null | undefined>(undefined);
  protected readonly nameError = signal(false);
  private readonly name = viewChild<ElementRef<HTMLInputElement>>('name');
  protected readonly feed = paged((p) =>
    this.store.api.warehouses({ ...p, storeId: this.store.id() }),
  );
  protected edit(item: Warehouse | null) {
    this.editing.set(item);
    this.nameError.set(false);
    requestAnimationFrame(() => this.name()?.nativeElement.focus());
  }
  protected async save(name: string, address: AddressInput) {
    this.nameError.set(!name.trim());
    if (this.nameError()) {
      this.name()?.nativeElement.focus();
      return;
    }
    const id = this.editing()?.id;
    const storeId = this.store.id();
    const body = { name, ...address };
    const request = id
      ? this.store.api.editWarehouse({ storeId, id, body })
      : this.store.api.addWarehouse({ storeId, body });
    if (await this.actions.run(request, 'Warehouse saved.')) {
      this.editing.set(undefined);
      this.feed.reset();
    }
  }
  protected async remove(item: Warehouse) {
    if (
      confirm('Delete warehouse ' + item.name + '?') &&
      (await this.actions.run(
        this.store.api.deleteWarehouse({ id: item.id, storeId: this.store.id() }),
        'Warehouse deleted.',
      ))
    ) {
      this.editing.set(undefined);
      this.feed.reset();
    }
  }
}
