import { Component, ChangeDetectionStrategy, inject, viewChild, ElementRef } from '@angular/core';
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
  protected readonly theme = inject(Theme);
  private readonly router = inject(Router);
  private readonly content = viewChild.required<ElementRef<HTMLElement>>('content');
  protected focusContent() {
    if (this.router.navigated) this.content().nativeElement.focus({ preventScroll: true });
  }
}
