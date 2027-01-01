import { Injectable, inject } from '@angular/core';
import { catchError, forkJoin, map, of, timeout } from 'rxjs';
import { SystemService } from '../../core/generated/services/system.service';

@Injectable({ providedIn: 'root' })
export class StatusRepository {
  private readonly api = inject(SystemService);
  check() {
    return forkJoin({
      health: this.api.getHealth().pipe(
        timeout(5000),
        map((result) => result.data.status === 'UP'),
        catchError(() => of(false)),
      ),
      ready: this.api.getReady().pipe(
        timeout(5000),
        map((result) => result.data.status === 'READY'),
        catchError(() => of(false)),
      ),
    });
  }
}
