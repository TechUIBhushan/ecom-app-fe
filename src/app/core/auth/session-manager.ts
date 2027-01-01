import { DOCUMENT, inject, Injectable } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';
import { AuthService } from '../generated/services/auth.service';
import { AuthStore, Session } from './auth-store';

@Injectable({ providedIn: 'root' })
export class SessionManager {
  private readonly api = inject(AuthService);
  private readonly store = inject(AuthStore);
  private readonly document = inject(DOCUMENT);
  private pending?: Promise<Session>;

  async restore() {
    if (this.store.initialized()) return;
    if (
      !this.document.cookie?.split(';').some((value) => value.trim().startsWith('__Host-xsrf='))
    ) {
      this.store.setSession(null);
      return;
    }
    try {
      await this.refresh();
    } catch {
      /* A rejected session returns the visitor to guest navigation. */
    }
  }

  refresh() {
    // Single-use refresh cookies must also be serialized between tabs.
    if (!this.pending) {
      const original = this.store.session();
      const rotate = async () => {
        const response = await firstValueFrom(this.api.postRefreshToken().pipe(timeout(10000)));
        if (
          this.store.session() !== original ||
          (original && response.data.sessionId !== original.sessionId)
        ) {
          throw new Error('Session changed during refresh');
        }
        this.store.setSession(response.data);
        return response.data;
      };
      const locks = this.document.defaultView?.navigator.locks;
      this.pending = (locks ? locks.request('ecom-session', rotate) : rotate())
        .catch((error) => {
          if (this.store.session() === original) this.store.setSession(null);
          throw error;
        })
        .finally(() => {
          this.pending = undefined;
        });
    }
    return this.pending;
  }
}
