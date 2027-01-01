import { Component, ChangeDetectionStrategy, inject, RESPONSE_INIT } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-forbidden',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<h1>Access denied</h1>
    <p>
      You don’t have permission to open this page. <a routerLink="/account">Go to my account</a>
    </p>`,
  styles: `
    :host {
      display: block;
      text-align: center;
      margin-inline: var(--gutter);
    }
    p {
      margin-top: 1rem;
    }
    a {
      display: inline-block;
    }
  `,
})
export class Forbidden {
  constructor() {
    const response = inject(RESPONSE_INIT);
    if (response) response.status = 403;
  }
}
