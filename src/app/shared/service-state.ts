import { Component, ChangeDetectionStrategy, input } from '@angular/core';
@Component({
  selector: 'app-service-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` @if (available() === undefined) {
      <span class="skeleton" animate.leave="leave">Checking</span>
    } @else {
      <span [class.failed]="!available()" animate.enter="enter">{{
        available() ? 'Operational' : 'Unavailable'
      }}</span>
    }`,
  styles: `
    :host {
      display: grid;
    }
    span {
      grid-area: 1/1;
      align-self: center;
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
      justify-self: start;
      color: var(--accent);
      background: var(--tint);
      border-radius: 2rem;
      padding: 0.3rem 0.8rem;
      font-size: 0.875rem;
      font-weight: 650;
    }
    span::before {
      content: '';
      width: 0.48rem;
      height: 0.48rem;
      border-radius: 50%;
      background: currentColor;
    }
    .failed {
      background: var(--warning);
      color: var(--danger);
    }
    .skeleton {
      color: var(--muted);
      background: var(--page);
      min-width: 7.5rem;
    }
  `,
})
export class ServiceState {
  readonly available = input.required<boolean | undefined>();
}
