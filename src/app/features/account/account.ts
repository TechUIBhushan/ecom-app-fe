import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterOutlet, RouterLinkActive } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { firstValueFrom } from 'rxjs';
import { AuthStore } from '../../core/auth/auth-store';
import { AuthService } from '../../core/generated/services/auth.service';

@Component({
  selector: 'app-account',
  imports: [MatButtonModule, RouterOutlet, RouterLinkActive, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` @if (store.user()) {
      <aside>
        <nav aria-label="My account">
          <a
            routerLink="/account"
            routerLinkActive="current"
            [routerLinkActiveOptions]="{ exact: true }"
            ariaCurrentWhenActive="page"
            >Profile</a
          >
          <a routerLink="orders" routerLinkActive="current" ariaCurrentWhenActive="page">Orders</a>
          <a routerLink="wishlist" routerLinkActive="current" ariaCurrentWhenActive="page"
            >Wishlist</a
          >
          <a routerLink="returns" routerLinkActive="current" ariaCurrentWhenActive="page"
            >Returns</a
          >
          <a routerLink="reviews" routerLinkActive="current" ariaCurrentWhenActive="page"
            >My reviews</a
          >
          <a routerLink="addresses" routerLinkActive="current" ariaCurrentWhenActive="page"
            >Addresses</a
          >
          <a routerLink="notifications" routerLinkActive="current" ariaCurrentWhenActive="page"
            >Notifications</a
          >
          <a routerLink="sessions" routerLinkActive="current" ariaCurrentWhenActive="page"
            >Sessions</a
          >
          <a routerLink="/panel">Store panel</a>
        </nav>
        @if (failed()) {
          <p role="alert">Could not sign out. Check your connection and try again.</p>
        }
        <button matButton="outlined" [disabled]="busy()" (click)="logout()">Sign out</button>
      </aside>
      <section tabindex="-1" #page>
        <router-outlet (activate)="page.focus({ preventScroll: true })" />
      </section>
    } @else {
      <p>Your session ended. <a routerLink="/login">Sign in</a></p>
    }`,
  styles: `
    @use '../../../styles/tokens';
    :host {
      @include tokens.frame(68rem);
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 1.5rem;
      align-items: start;
      overflow-wrap: anywhere;
    }
    nav {
      display: flex;
      gap: 0.25rem;
      flex-wrap: wrap;
      margin-bottom: 1rem;
    }
    a {
      font-size: 0.9rem;
      font-weight: 650;
      text-decoration: none;
      padding: 0.45rem 0.5rem;
      border-radius: 0.75rem;
      color: var(--muted);
    }
    .current,
    a:hover {
      color: var(--accent);
      background: var(--tint);
    }
    section:focus {
      outline: none;
    }
    @include tokens.desktop {
      :host {
        grid-template-columns: 13rem minmax(0, 1fr);
        gap: clamp(2rem, 6vw, 5rem);
      }
      nav {
        display: grid;
      }
      a {
        padding: 0.8rem 1rem;
        font-size: 1rem;
      }
    }
    @media print {
      aside {
        display: none;
      }
      :host {
        display: block;
        width: 100%;
      }
    }
  `,
})
export class Account {
  protected readonly store = inject(AuthStore);
  private readonly api = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly busy = signal(false);
  protected readonly failed = signal(false);
  protected async logout() {
    this.busy.set(true);
    this.failed.set(false);
    try {
      await firstValueFrom(this.api.postLogout());
      this.store.setSession(null);
      await this.router.navigateByUrl('/login');
    } catch {
      this.failed.set(true);
    } finally {
      this.busy.set(false);
    }
  }
}
