import { ChangeDetectionStrategy, Component, computed, inject, Injectable } from '@angular/core';
import { ActivatedRoute, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { AuthStore } from '../../core/auth/auth-store';
import type { MyStoresResponse } from '../../core/generated/models';
import { PanelService } from '../../core/generated/services/panel.service';

export type Shop = MyStoresResponse['data'][number];
export function permitted(shop: Shop, access?: 'owner' | 'manager') {
  if (access === 'owner') return shop.role === 'OWNER';
  return access !== 'manager' || shop.role !== 'CLERK';
}

@Injectable()
export class StoreContext {
  private readonly route = toSignal(inject(ActivatedRoute).data, { requireSync: true });
  readonly api = inject(PanelService);
  readonly shop = computed(() => this.route()['shop'] as Shop);
  readonly id = computed(() => this.shop().id);
  readonly owner = computed(() => permitted(this.shop(), 'owner'));
  readonly manager = computed(() => permitted(this.shop(), 'manager'));
  readonly writable = computed(() => this.shop().status !== 'SUSPENDED');
  readonly manage = computed(() => this.manager() && this.writable());
}

@Component({
  selector: 'app-panel',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  providers: [StoreContext],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (auth.user()) {
      @for (shop of [store.shop()]; track shop.id) {
        <aside>
          <a routerLink="/panel">All my stores</a>
          <h2>{{ shop.name }}</h2>
          <small>{{ shop.role }} · {{ shop.status }}</small>
          <nav aria-label="Store panel">
            @if (store.manager()) {
              <a routerLink="dashboard" routerLinkActive="selected" ariaCurrentWhenActive="page"
                >Dashboard</a
              >
            }
            <a routerLink="products" routerLinkActive="selected" ariaCurrentWhenActive="page"
              >Products</a
            >
            <a routerLink="inventory" routerLinkActive="selected" ariaCurrentWhenActive="page"
              >Inventory</a
            >
            <a routerLink="warehouses" routerLinkActive="selected" ariaCurrentWhenActive="page"
              >Warehouses</a
            >
            <a routerLink="orders" routerLinkActive="selected" ariaCurrentWhenActive="page"
              >Orders</a
            >
            <a routerLink="returns" routerLinkActive="selected" ariaCurrentWhenActive="page"
              >Returns</a
            >
            @if (store.manager()) {
              <a routerLink="coupons" routerLinkActive="selected" ariaCurrentWhenActive="page"
                >Coupons</a
              >
            }
            @if (store.owner()) {
              <a routerLink="staff" routerLinkActive="selected" ariaCurrentWhenActive="page"
                >Staff</a
              >
              <a routerLink="settings" routerLinkActive="selected" ariaCurrentWhenActive="page"
                >Settings</a
              >
            }
          </nav>
        </aside>
        <section #page tabindex="-1">
          @if (!store.writable()) {
            <p role="status">This store is suspended. Changes are disabled.</p>
          }
          @if (shop.status === 'PENDING') {
            <p role="status">
              Awaiting approval. Products will be public once the store is active.
            </p>
          }
          <router-outlet (activate)="page.focus({ preventScroll: true })" />
        </section>
      }
    } @else {
      <a routerLink="/login">Sign in again</a>
    }
  `,
  styles: `
    @use '../../../styles/tokens';
    :host {
      @include tokens.frame(76rem);
      display: grid;
      gap: 1.5rem;
      align-items: start;
      grid-template-columns: minmax(0, 1fr);
      overflow-wrap: anywhere;
    }
    h2 {
      margin: 0.65rem 0 0.2rem;
      font-size: 1.35rem;
    }
    small {
      color: var(--muted);
      letter-spacing: 0.06em;
    }
    nav {
      display: flex;
      flex-wrap: wrap;
      gap: 0.25rem;
      margin-top: 1rem;
    }
    a {
      font-weight: 650;
      font-size: 0.95rem;
    }
    nav a {
      padding: 0.55rem 0.65rem;
      text-decoration: none;
      border-radius: 0.75rem;
      color: var(--muted);
    }
    nav a:hover,
    .selected {
      background: var(--tint);
      color: var(--accent);
    }
    section:focus {
      outline: none;
    }
    [role='status'] {
      background: var(--warning);
      color: var(--danger);
      padding: 1rem;
      border-radius: 1rem;
    }
    @include tokens.desktop {
      :host {
        grid-template-columns: 13rem minmax(0, 1fr);
        gap: clamp(1.5rem, 4vw, 4rem);
      }
      nav {
        display: grid;
      }
      nav a {
        padding: 0.8rem 1rem;
      }
    }
  `,
})
export class Panel {
  protected readonly store = inject(StoreContext);
  protected readonly auth = inject(AuthStore);
}
