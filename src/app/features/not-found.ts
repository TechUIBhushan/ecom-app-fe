import { ChangeDetectionStrategy, Component, inject, RESPONSE_INIT } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<h1>Page not found</h1>
    <p>Check the address or <a routerLink="/status">view system status</a>.</p>`,
  styles: `
    :host {
      display: block;
      margin-inline: var(--gutter);
      text-align: center;
    }
    p {
      margin-top: 1rem;
    }
    a {
      display: inline-block;
    }
  `,
})
export class NotFound {
  constructor() {
    const response = inject(RESPONSE_INIT);
    if (response) response.status = 404;
  }
}
