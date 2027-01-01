import { inject } from '@angular/core';
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, from, of, switchMap, throwError } from 'rxjs';
import { AuthStore, Session } from './auth-store';
import { SessionManager } from './session-manager';
import { environment } from '../../../environments/environment';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const prefix = environment.apiUrl + '/';
  if (!request.url.startsWith(prefix)) return next(request);
  const path = request.url.slice(prefix.length).split('?')[0];
  const needsBearer =
    path === 'auth/logout' ||
    path === 'auth/logout-all' ||
    path === 'auth/change-password' ||
    path === 'auth/2fa' ||
    path === 'auth/2fa/enable';
  if (path.startsWith('auth/') && !needsBearer) return next(request);
  const store = inject(AuthStore);
  const original = store.session();
  if (!original || request.headers.has('Authorization')) return next(request);
  const manager = inject(SessionManager);
  const send = (session: Session) =>
    next(request.clone({ setHeaders: { Authorization: 'Bearer ' + session.accessToken } }));
  return send(original).pipe(
    catchError((error) => {
      const current = store.session();
      if (
        !(error instanceof HttpErrorResponse) ||
        error.status !== 401 ||
        current?.sessionId !== original.sessionId
      )
        return throwError(() => error);
      // A delayed 401 may arrive after the first request already rotated the session.
      const renewed = current !== original ? of(current) : from(manager.refresh());
      return renewed.pipe(
        switchMap((session) =>
          session.sessionId === original.sessionId ? send(session) : throwError(() => error),
        ),
      );
    }),
  );
};
