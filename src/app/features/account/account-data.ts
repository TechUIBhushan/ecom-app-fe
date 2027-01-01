import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injectable,
  Signal,
  inject,
  input,
  signal,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { MatButtonModule } from '@angular/material/button';
import { Observable, firstValueFrom, timeout } from 'rxjs';

interface LoadState {
  isLoading: Signal<boolean>;
  error: Signal<unknown>;
  reload(): boolean;
}

function problem(error: unknown, fallback: string) {
  if (!(error instanceof HttpErrorResponse)) return fallback;
  switch (error.error?.error?.code) {
    case 'RETURN_INELIGIBLE':
      return 'Returns are available for seven days after delivery.';
    case 'REVIEW_EXISTS':
      return 'You already reviewed this product. Edit it in My reviews.';
    case 'PURCHASE_REQUIRED':
      return 'You can review this product after delivery.';
    case 'UNPAID':
      return 'An invoice is available after payment.';
    case 'SHIPMENT_NOT_FOUND':
      return 'Tracking will appear once the store ships your order.';
    case 'INVALID_TRANSITION':
      return 'The order status changed. Refresh the order and try again.';
    case 'STALE_CART':
      return 'Your bag changed. Check your bag and retry.';
    case 'INSUFFICIENT_STOCK':
    case 'UNAVAILABLE_LINE':
      return 'Some items are unavailable. Check your bag before trying again.';
  }
  if (error.status === 401) return 'Your session ended. Sign in again.';
  if (error.status === 404) return 'This item is no longer available.';
  if (error.status === 409 && error.url?.endsWith('/wishlist/items'))
    return 'This product is already on your wishlist.';
  if (error.status === 409)
    return 'This change conflicts with an existing record. Refresh to see its latest status.';
  if (error.status === 422) return 'Check your entries and try again.';
  return fallback;
}

@Injectable()
export class AccountActions {
  private readonly destroy = inject(DestroyRef);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly success = signal('');
  async run(request: Observable<unknown>, message: string) {
    if (this.busy()) return false;
    this.busy.set(true);
    this.error.set('');
    this.success.set('');
    try {
      await firstValueFrom(request.pipe(timeout(15000)));
      this.success.set(message);
      return !this.destroy.destroyed;
    } catch (error) {
      this.error.set(problem(error, 'Could not save your changes. Please try again.'));
      return false;
    } finally {
      this.busy.set(false);
    }
  }
}

@Component({
  selector: 'app-action-status',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (actions.error()) {
      <p role="alert">{{ actions.error() }}</p>
    } @else if (actions.busy()) {
      <p role="status">Saving…</p>
    } @else if (actions.success()) {
      <p role="status">{{ actions.success() }}</p>
    }
  `,
  styles:
    ':host:empty {display:none} [role=alert]{color:var(--danger)} [role=status]{color:var(--accent)}',
})
export class ActionStatus {
  protected readonly actions = inject(AccountActions);
}

@Component({
  selector: 'app-load-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule],
  template: ` @if (source().error(); as error) {
      <p role="alert">{{ describe(error, 'Could not load this page. Please try again.') }}</p>
      <button matButton="outlined" (click)="source().reload()">Try again</button>
    } @else if (source().isLoading()) {
      <p role="status">Loading…</p>
      <div class="placeholder" aria-hidden="true"></div>
    }`,
  styles: `
    :host:empty {
      display: none;
    }
    [role='alert'] {
      color: var(--danger);
    }
    .placeholder {
      height: 5rem;
      margin-top: 0.75rem;
      border-radius: 1rem;
      background: var(--line);
    }
  `,
})
export class LoadStatus {
  readonly source = input.required<LoadState>();
  protected readonly describe = problem;
}

type Page<T> = { data: T[]; meta: { nextCursor?: string | null } };
type Params = { limit: number; cursor?: string };
export function paged<T>(read: (params: Params) => Observable<Page<T>>) {
  const cursors = signal<string[]>([]);
  const data = rxResource({
    params: () => read({ limit: 10, cursor: cursors().at(-1) }),
    stream: ({ params }) => params.pipe(timeout(15000)),
  });
  return {
    data,
    hasPrevious: () => cursors().length > 0,
    hasNext: () => data.hasValue() && !!data.value().meta.nextCursor,
    next: () => {
      const cursor = data.hasValue() && data.value().meta.nextCursor;
      if (cursor) cursors.update((history) => [...history, cursor]);
    },
    previous: () => cursors.update((history) => history.slice(0, -1)),
    reset: () => cursors.set([]),
  };
}

@Component({
  selector: 'app-pager',
  imports: [MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` @if (feed().hasNext() || feed().hasPrevious()) {
    <nav aria-label="Pagination">
      <button
        matButton="outlined"
        [disabled]="feed().data.isLoading() || !feed().hasPrevious()"
        (click)="feed().previous()"
      >
        Previous
      </button>
      <button
        matButton="outlined"
        [disabled]="feed().data.isLoading() || !feed().hasNext()"
        (click)="feed().next()"
      >
        Next
      </button>
    </nav>
  }`,
  styles:
    'nav{display:flex;justify-content:space-between;gap:.5rem;flex-wrap:wrap;margin-block:1rem}',
})
export class Pager {
  readonly feed = input.required<ReturnType<typeof paged<unknown>>>();
}
