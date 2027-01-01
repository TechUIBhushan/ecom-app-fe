import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of, Subject } from 'rxjs';
import { AccountActions, paged } from './account-data';

describe('Account data', () => {
  it('preserves server cursors and resets the cursor when a filter changes', async () => {
    const status = signal('paid');
    const calls: string[] = [];
    const feed = TestBed.runInInjectionContext(() =>
      paged(({ cursor }) => {
        const filter = status();
        calls.push(filter + ':' + (cursor ?? 'first'));
        return of({ data: [filter], meta: { nextCursor: cursor ? null : 'opaque' } });
      }),
    );
    await vi.waitFor(() => expect(feed.hasNext()).toBe(true));
    feed.next();
    await vi.waitFor(() => expect(feed.hasNext()).toBe(false));
    expect(feed.hasPrevious()).toBe(true);
    feed.previous();
    await vi.waitFor(() => expect(feed.hasNext()).toBe(true));
    feed.next();
    await vi.waitFor(() => expect(calls).toHaveLength(4));
    status.set('pending');
    feed.reset();
    await vi.waitFor(() =>
      expect(calls).toEqual([
        'paid:first',
        'paid:opaque',
        'paid:first',
        'paid:opaque',
        'pending:first',
      ]),
    );
    expect(feed.hasPrevious()).toBe(false);
  });
  it('blocks duplicate submissions until the write completes', async () => {
    TestBed.configureTestingModule({ providers: [AccountActions] });
    const actions = TestBed.inject(AccountActions);
    const write = new Subject<void>();
    const first = actions.run(write, 'Saved');
    expect(await actions.run(of(null), 'Duplicate')).toBe(false);
    write.next();
    expect(await first).toBe(true);
    expect(actions.success()).toBe('Saved');
    expect(actions.busy()).toBe(false);
  });
});
