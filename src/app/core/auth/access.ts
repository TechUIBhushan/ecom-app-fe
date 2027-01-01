import { Directive, inject, input, computed } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Access, AuthStore } from './auth-store';
import { SessionManager } from './session-manager';

export function requireAccess(access: Access = {}): CanActivateFn {
  return async (_, state) => {
    const store = inject(AuthStore);
    const router = inject(Router);
    await inject(SessionManager).restore();
    if (!store.user())
      return router.createUrlTree(['/login'], {
        queryParams: { next: state.url === '/account' ? null : state.url },
      });
    return store.allows(access) || router.parseUrl('/forbidden');
  };
}

@Directive({ selector: '[appAccess]', host: { '[hidden]': '!allowed()' } })
export class AccessDirective {
  readonly appAccess = input.required<Access>();
  private readonly store = inject(AuthStore);
  protected readonly allowed = computed(() => this.store.allows(this.appAccess()));
}
