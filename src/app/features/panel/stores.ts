import {
  Component,
  ChangeDetectionStrategy,
  inject,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CurrencyPipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { form, FormField, required, pattern, maxLength } from '@angular/forms/signals';
import { tap } from 'rxjs';
import { PanelService } from '../../core/generated/services/panel.service';
import { AccountActions, ActionStatus, LoadStatus, Pager, paged } from '../account/account-data';
import { StoreContext, type Shop } from './panel';

@Component({
  selector: 'app-shop-form',
  imports: [FormField, MatButtonModule],
  styleUrl: 'panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <form (submit)="$event.preventDefault(); save()" novalidate>
    <label
      >Store name<input [formField]="editor.name" aria-describedby="name-error" /><small
        id="name-error"
      >
        @if (editor.name().touched() && editor.name().invalid()) {
          Enter a name up to 120 characters.
        }
      </small></label
    >
    <label
      >Store slug<input [formField]="editor.slug" aria-describedby="slug-error" /><small
        id="slug-error"
      >
        @if (editor.slug().touched() && editor.slug().invalid()) {
          Use lowercase words or numbers joined with hyphens, up to 120 characters.
        }
      </small></label
    >
    <label
      >Shipping fee (₹)<input
        inputmode="decimal"
        [formField]="editor.fee"
        aria-describedby="fee-error"
      /><small id="fee-error">
        @if (editor.fee().touched() && editor.fee().invalid()) {
          Enter a nonnegative amount with up to two decimal places.
        }
      </small></label
    >
    <div>
      <button matButton="filled" [disabled]="actions.busy()">
        {{ initial() ? 'Save store' : 'Create store' }}
      </button>
    </div>
  </form>`,
})
class ShopForm {
  protected readonly actions = inject(AccountActions);
  readonly initial = input<Shop>();
  readonly saved = output<{ name: string; slug: string; shippingFee: number }>();
  private readonly draft = linkedSignal(() => ({
    name: this.initial()?.name ?? '',
    slug: this.initial()?.slug ?? '',
    fee: String((this.initial()?.shippingFee ?? 0) / 100),
  }));
  protected readonly editor = form(this.draft, (p) => {
    required(p.name);
    pattern(p.name, /\S/);
    maxLength(p.name, 120);
    required(p.slug);
    pattern(p.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    maxLength(p.slug, 120);
    required(p.fee);
    pattern(p.fee, /^\d{1,12}(?:\.\d{1,2})?$/);
  });
  protected save() {
    const fields = [this.editor.name(), this.editor.slug(), this.editor.fee()];
    fields.forEach((f) => f.markAsTouched());
    if (this.editor().invalid()) {
      fields.find((f) => f.invalid())?.focusBoundControl();
      return;
    }
    const { name, slug, fee } = this.draft();
    this.saved.emit({ name, slug, shippingFee: Math.round(Number(fee) * 100) });
  }
}

@Component({
  selector: 'app-stores',
  imports: [ShopForm, RouterLink, CurrencyPipe, MatButtonModule, ActionStatus, LoadStatus, Pager],
  providers: [AccountActions],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: 'panel.scss',
  styles: `
    @use '../../../styles/tokens';
    :host {
      @include tokens.frame(60rem);
    }
  `,
  template: ` <div class="row between">
      <h1>Store panel</h1>
      <a routerLink="/account">My account</a>
    </div>
    @if (retry) {
      <p role="alert">Could not verify your store access. Select a store to try again.</p>
    }
    <app-load-state [source]="feed.data" />
    @if (feed.data.hasValue()) {
      <div class="grid">
        @for (shop of feed.data.value().data; track shop.id) {
          <article class="panel" animate.enter="enter">
            <div class="row between">
              <h2>{{ shop.name }}</h2>
              <span class="pill">{{ shop.status }}</span>
            </div>
            <p class="muted">
              {{ shop.role }} · {{ shop.shippingFee / 100 | currency: 'INR' }} shipping
            </p>
            <a
              matButton="outlined"
              [routerLink]="[shop.id, shop.role === 'CLERK' ? 'orders' : 'dashboard']"
              >Open {{ shop.name }}</a
            >
          </article>
        } @empty {
          <p>
            You don’t manage any stores yet. Create a store or share your profile user ID with a
            store owner.
          </p>
        }
      </div>
      <app-pager [feed]="feed" />
    }
    <details class="panel">
      <summary>New store</summary>
      <app-shop-form (saved)="create($event)" /><app-action-status />
    </details>`,
})
export class Stores {
  private readonly api = inject(PanelService);
  private readonly router = inject(Router);
  private readonly actions = inject(AccountActions);
  protected readonly retry = inject(ActivatedRoute).snapshot.queryParamMap.has('retry');
  protected readonly feed = paged((p) => this.api.myStores(p));
  protected async create(body: { name: string; slug: string; shippingFee: number }) {
    let id = '';
    if (
      await this.actions.run(
        this.api.createStore({ body }).pipe(tap((r) => (id = r.data.id))),
        'Store created.',
      )
    )
      await this.router.navigate(['/panel', id, 'dashboard']);
  }
}

@Component({
  selector: 'app-store-settings',
  imports: [ShopForm, MatButtonModule, ActionStatus],
  providers: [AccountActions],
  styleUrl: 'panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <h1>Store settings</h1>
    @if (store.writable()) {
      <section class="panel">
        <app-shop-form [initial]="store.shop()" (saved)="edit($event)" /><app-action-status />
      </section>
      <div>
        <button class="danger" matButton="outlined" [disabled]="actions.busy()" (click)="remove()">
          Delete store
        </button>
      </div>
    }`,
})
export class Settings {
  protected readonly store = inject(StoreContext);
  protected readonly actions = inject(AccountActions);
  private readonly router = inject(Router);
  protected async edit(body: { name: string; slug: string; shippingFee: number }) {
    const storeId = this.store.id();
    if (await this.actions.run(this.store.api.editStore({ storeId, body }), 'Store updated.'))
      await this.router.navigate(['/panel', storeId, 'dashboard']);
  }
  protected async remove() {
    if (
      confirm('Delete this store and remove all staff access?') &&
      (await this.actions.run(
        this.store.api.deleteStore({ storeId: this.store.id() }),
        'Store deleted.',
      ))
    )
      await this.router.navigateByUrl('/panel');
  }
}
