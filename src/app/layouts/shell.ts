import { CartStore } from '../features/cart/cart-store';
import { AuthStore } from '../core/auth/auth-store';
import { SessionManager } from '../core/auth/session-manager';
import {
  afterNextRender,
  Component,
  ChangeDetectionStrategy,
  inject,
  viewChild,
  computed,
  effect,
  untracked,
  ElementRef,
} from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { Theme } from '../core/theme';

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="skip" href="#main" (click)="$event.preventDefault(); content.focus()"
      >Skip to content</a
    >
    <header>
      <div>
        <a routerLink="/" class="brand"
          ><span aria-hidden="true"><i class="icon shopping-bag"></i></span>Ecom</a
        >
        <a class="shop" routerLink="/products">Shop all</a>
        <form role="search" (submit)="$event.preventDefault(); search(term.value)">
          <i class="icon search" aria-hidden="true"></i>
          <input
            #term
            type="search"
            name="q"
            aria-label="Search products"
            maxlength="100"
            placeholder="Search products"
            [value]="query()"
          />
          <button aria-label="Submit search">
            <i class="icon arrow-right" aria-hidden="true"></i>
          </button>
        </form>
        <nav aria-label="Account">
          @if (auth.user()) {
            <a routerLink="/account">My account</a>
          } @else {
            <a routerLink="/login">Sign in</a>
          }
        </nav>
        <a
          matIconButton
          class="bag"
          [attr.aria-label]="'Shopping bag, ' + cart.count() + ' items'"
          routerLink="/cart"
        >
          <i class="icon shopping-bag" aria-hidden="true"></i>
          @if (cart.count()) {
            <sup aria-hidden="true">{{ cart.count() }}</sup>
          }
        </a>
        <button
          matIconButton
          aria-label="Dark theme"
          [attr.aria-pressed]="theme.dark()"
          (click)="theme.toggle()"
        >
          <i
            aria-hidden="true"
            class="icon"
            [class.sun]="theme.dark()"
            [class.moon]="!theme.dark()"
          ></i>
        </button>
      </div>
    </header>
    <main id="main" #content tabindex="-1"><router-outlet (activate)="focusContent()" /></main>
  `,
  styleUrl: './shell.scss',
})
export class Shell {
  protected readonly cart = inject(CartStore);
  protected readonly auth = inject(AuthStore);
  constructor() {
    const sessions = inject(SessionManager);
    afterNextRender(() => void sessions.restore());
    effect(() => {
      if (!this.auth.user()) return;
      untracked(() => {
        if (!this.cart.bag()) void this.cart.read();
      });
    });
  }
  protected readonly theme = inject(Theme);
  private readonly router = inject(Router);
  protected readonly query = computed(
    () => this.router.lastSuccessfulNavigation()?.finalUrl?.queryParams['q'] ?? '',
  );
  protected search(value: string) {
    void this.router.navigate(['/products'], { queryParams: { q: value.trim() || null } });
  }
  private readonly content = viewChild.required<ElementRef<HTMLElement>>('content');
  protected focusContent() {
    if (this.router.navigated) this.content().nativeElement.focus({ preventScroll: true });
  }
}
