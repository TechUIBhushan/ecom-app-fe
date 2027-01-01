import { computed } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import type { RefreshTokenResponse } from '../generated/models/refresh-token-response';

export type Session = RefreshTokenResponse['data'];
export type Access = { role?: string; permission?: string };

export const AuthStore = signalStore(
  { providedIn: 'root' },
  withState({ session: null as Session | null, initialized: false }),
  withComputed(({ session }) => ({ user: computed(() => session()?.user) })),
  withMethods((store) => ({
    setSession(session: Session | null) {
      patchState(store, { session, initialized: true });
    },
    allows({ role, permission }: Access) {
      const user = store.user();
      return (
        !!user &&
        (!role || user.roles.includes(role)) &&
        (!permission || user.permissions.includes(permission))
      );
    },
  })),
);
