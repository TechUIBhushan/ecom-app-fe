import { AuthStore } from '../core/auth/auth-store';
import { SessionManager } from '../core/auth/session-manager';
import {
  afterNextRender,
  Component,
  ChangeDetectionStrategy,
  inject,
  viewChild,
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
        <nav aria-label="Account">
          @if (auth.user()) {
            <a routerLink="/account">My account</a>
          } @else {
            <a routerLink="/login">Sign in</a>
          }
        </nav>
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
  protected readonly auth = inject(AuthStore);
  constructor() {
    const sessions = inject(SessionManager);
    afterNextRender(() => void sessions.restore());
  }
  protected readonly theme = inject(Theme);
  private readonly router = inject(Router);
  private readonly content = viewChild.required<ElementRef<HTMLElement>>('content');
  protected focusContent() {
    if (this.router.navigated) this.content().nativeElement.focus({ preventScroll: true });
  }
}
