import { EMPTY, expand, reduce, timeout, type Observable } from 'rxjs';

// Select controls must also offer records beyond the first API page.
export function options<T>(
  read: (params: {
    limit: number;
    cursor?: string;
  }) => Observable<{ data: T[]; meta: { nextCursor?: string | null } }>,
) {
  return read({ limit: 100 }).pipe(
    expand((page) =>
      page.meta.nextCursor ? read({ limit: 100, cursor: page.meta.nextCursor }) : EMPTY,
    ),
    timeout(15000),
    reduce((all, page) => all.concat(page.data), [] as T[]),
  );
}
