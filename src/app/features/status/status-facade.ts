import { computed, inject, Injectable } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { map, startWith, Subject, switchMap } from 'rxjs';
import { StatusRepository } from './status-repository';

@Injectable()
export class StatusFacade {
  private readonly repository = inject(StatusRepository);
  private readonly checks = new Subject<void>();
  readonly result = toSignal(
    this.checks.pipe(
      switchMap(() =>
        this.repository.check().pipe(
          map((status) => ({ ...status, checkedAt: new Date() })),
          startWith(undefined),
        ),
      ),
    ),
  );
  readonly summary = computed(() => {
    const result = this.result();
    if (!result) return 'Checking services…';
    if (!result.health && !result.ready) return 'Unable to reach services';
    return result.health && result.ready ? 'All systems operational' : 'Partial service disruption';
  });
  refresh() {
    this.checks.next();
  }
}
