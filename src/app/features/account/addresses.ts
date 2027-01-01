import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { AddressForm, AddressInput } from '../../shared/address-form';
import { CheckoutService } from '../../core/generated/services/checkout.service';
import { CustomerService } from '../../core/generated/services/customer.service';
import type { ListAddressesResponse } from '../../core/generated/models';
import { AccountActions, ActionStatus, LoadStatus, paged, Pager } from './account-data';

type Address = ListAddressesResponse['data'][number];
@Component({
  selector: 'app-addresses',
  imports: [MatButtonModule, AddressForm, LoadStatus, ActionStatus, Pager],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [AccountActions],
  styleUrl: 'account.scss',
  template: ` <div class="row between">
      <h1>Addresses</h1>
      @if (!editing()) {
        <button matButton="filled" (click)="editing.set('new')">Add address</button>
      }
    </div>
    <app-action-status />
    @if (editing(); as edit) {
      <section class="panel" animate.enter="enter">
        <h2>{{ edit === 'new' ? 'New address' : 'Edit address' }}</h2>
        <app-address-form
          [busy]="actions.busy()"
          [initial]="edit === 'new' ? undefined : edit"
          (saved)="save(edit, $event)"
        />
        <div>
          <button matButton [disabled]="actions.busy()" (click)="editing.set(null)">Cancel</button>
        </div>
      </section>
    } @else {
      <app-load-state [source]="feed.data" />
      @if (feed.data.hasValue()) {
        @for (address of feed.data.value().data; track address.id) {
          <article class="panel" animate.enter="enter">
            <h2>{{ address.recipient }}</h2>
            <p>
              {{ address.line1 }} {{ address.line2 }}<br />{{ address.city }}, {{ address.region }}
              {{ address.postalCode }} · {{ address.country }}
            </p>
            <p>{{ address.phone }}</p>
            <div class="row">
              <button
                matButton="outlined"
                (click)="editing.set(address)"
                [disabled]="actions.busy()"
              >
                Edit address
              </button>
              <button matButton [disabled]="actions.busy()" (click)="remove(address.id)">
                Delete address
              </button>
            </div>
          </article>
        } @empty {
          <p class="panel">You have no saved addresses.</p>
        }
      }
      <app-pager [feed]="feed" />
    }`,
})
export class Addresses {
  private readonly api = inject(CustomerService);
  private readonly checkout = inject(CheckoutService);
  protected readonly actions = inject(AccountActions);
  protected readonly feed = paged((params) => this.checkout.listAddresses(params));
  protected readonly editing = signal<Address | 'new' | null>(null);
  protected async save(edit: Address | 'new', body: AddressInput) {
    const request =
      edit === 'new'
        ? this.checkout.saveAddress({ body })
        : this.api.updateAddress({ id: edit.id, body });
    if (await this.actions.run(request, 'Address saved.')) {
      this.editing.set(null);
      if (edit === 'new') this.feed.reset();
      else this.feed.data.reload();
    }
  }
  protected async remove(id: string) {
    if (
      confirm('Delete this saved address?') &&
      (await this.actions.run(this.api.deleteAddress({ id }), 'Address deleted.'))
    )
      this.feed.reset();
  }
}
