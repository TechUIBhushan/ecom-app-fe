import { Component, ChangeDetectionStrategy, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import type { CouponsResponse } from '../../core/generated/models';
import { StoreContext } from './panel';
import { AccountActions, ActionStatus, LoadStatus, Pager, paged } from '../account/account-data';
type Coupon = CouponsResponse['data'][number];

@Component({
  selector: 'app-coupons',
  imports: [MatButtonModule, DatePipe, ActionStatus, LoadStatus, Pager],
  providers: [AccountActions],
  styleUrl: 'panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <div class="row between">
      <h1>Coupons</h1>
      @if (store.manage()) {
        <button matButton="filled" (click)="editing.set(null)">New coupon</button>
      }
    </div>
    @if (editing() !== undefined && store.manage()) {
      @let item = editing();
      <form
        class="panel"
        (submit)="
          $event.preventDefault(); save(code.value, discount.valueAsNumber, start.value, end.value)
        "
      >
        <h2>{{ item ? 'Edit coupon' : 'Create coupon' }}</h2>
        <div class="grid">
          <label
            >Code<input #code required maxlength="40" pattern=".*\\S.*" [value]="item?.code ?? ''"
          /></label>
          <label
            >Discount (%)<input
              #discount
              type="number"
              required
              min="0.01"
              max="100"
              step="0.01"
              [value]="item ? item.discountBps / 100 : ''"
          /></label>
          <label
            >Starts (UTC)<input
              #start
              required
              type="datetime-local"
              step="0.001"
              [value]="item?.startsAt?.slice(0, -1) ?? ''"
              aria-describedby="dates"
          /></label>
          <label
            >Ends (UTC)<input
              #end
              required
              type="datetime-local"
              step="0.001"
              [value]="item?.endsAt?.slice(0, -1) ?? ''"
              aria-describedby="dates"
          /></label>
        </div>
        <small id="dates">The end time must be after the start time.</small>
        <div class="row">
          <button matButton="filled" [disabled]="actions.busy()">Save coupon</button
          ><button matButton type="button" (click)="editing.set(undefined)">Cancel</button>
        </div>
      </form>
    }
    <app-action-status />
    <form
      (submit)="$event.preventDefault(); filter.set(search.value.trim()); feed.reset()"
      class="row"
    >
      <label>Exact code<input #search type="search" maxlength="40" /></label
      ><button matButton="outlined">Find coupon</button>
    </form>
    <app-load-state [source]="feed.data" />
    @if (feed.data.hasValue()) {
      @for (item of feed.data.value().data; track item.id) {
        <article class="panel">
          <div class="row between">
            <h2>{{ item.code }}</h2>
            <span class="pill">{{ item.discountBps / 100 }}% off</span>
          </div>
          <p>
            {{ item.startsAt | date: 'medium' : 'UTC' }} –
            {{ item.endsAt | date: 'medium' : 'UTC' }} UTC
          </p>
          @if (store.manage()) {
            <div class="row">
              <button matButton="outlined" (click)="editing.set(item); focusEditor()">
                Edit coupon</button
              ><button matButton class="danger" [disabled]="actions.busy()" (click)="remove(item)">
                Delete coupon
              </button>
            </div>
          }
        </article>
      } @empty {
        <p>No coupons found.</p>
      }
    }
    <app-pager [feed]="feed" />`,
})
export class Coupons {
  protected readonly store = inject(StoreContext);
  protected readonly actions = inject(AccountActions);
  protected readonly filter = signal('');
  protected readonly editing = signal<Coupon | null | undefined>(undefined);
  protected readonly feed = paged((p) =>
    this.store.api.coupons({ ...p, storeId: this.store.id(), code: this.filter() || undefined }),
  );
  protected focusEditor() {
    requestAnimationFrame(() =>
      document.querySelector<HTMLInputElement>('app-coupons form.panel input')?.focus(),
    );
  }
  protected async save(code: string, discount: number, start: string, end: string) {
    const startsAt = new Date(start + 'Z').toISOString(),
      endsAt = new Date(end + 'Z').toISOString();
    if (startsAt >= endsAt) {
      this.actions.error.set('Choose a later end time.');
      return;
    }
    const body = { code, discountBps: Math.round(discount * 100), startsAt, endsAt };
    const id = this.editing()?.id;
    const storeId = this.store.id();
    const request = id
      ? this.store.api.editCoupon({ storeId, id, body })
      : this.store.api.addCoupon({ storeId, body });
    if (await this.actions.run(request, 'Coupon saved.')) {
      this.editing.set(undefined);
      this.feed.reset();
    }
  }
  protected async remove(item: Coupon) {
    if (
      confirm('Delete coupon ' + item.code + '?') &&
      (await this.actions.run(
        this.store.api.deleteCoupon({ storeId: this.store.id(), id: item.id }),
        'Coupon deleted.',
      ))
    ) {
      this.editing.set(undefined);
      this.feed.reset();
    }
  }
}
