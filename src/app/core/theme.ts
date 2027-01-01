import { afterNextRender, DOCUMENT, inject, Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Theme {
  private readonly root = inject(DOCUMENT).documentElement;
  private readonly active = signal(false);
  readonly dark = this.active.asReadonly();

  constructor() {
    afterNextRender(() => {
      let preference: string | null = null;
      try {
        preference = localStorage.getItem('theme');
      } catch {
        /* Storage may be blocked. */
      }
      this.apply(
        preference
          ? preference === 'dark'
          : window.matchMedia('(prefers-color-scheme: dark)').matches,
      );
    });
  }

  toggle() {
    this.apply(!this.dark());
    try {
      localStorage.setItem('theme', this.dark() ? 'dark' : 'light');
    } catch {
      /* Keep the current tab preference. */
    }
  }

  private apply(dark: boolean) {
    this.active.set(dark);
    this.root.dataset['theme'] = dark ? 'dark' : 'light';
  }
}
