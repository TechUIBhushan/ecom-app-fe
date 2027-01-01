import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { authInterceptor } from './auth-interceptor';
import { AuthStore } from './auth-store';

describe('Authenticated requests', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
  });
  it('coalesces concurrent and delayed 401s and preserves the current account', async () => {
    const store = TestBed.inject(AuthStore);
    const session = {
      accessToken: 'old',
      sessionId: 'session',
      expiresAt: '',
      user: { name: 'Test', email: '', id: '1', permissions: ['users.read'], roles: ['Admin'] },
    };
    store.setSession(session);
    expect(store.allows({ role: 'Admin', permission: 'users.read' })).toBe(true);
    expect(store.allows({ role: 'Admin', permission: 'users.write' })).toBe(false);
    const http = TestBed.inject(HttpClient);
    const controller = TestBed.inject(HttpTestingController);
    const url = '/api/v1/users/me';
    const results = Promise.all([1, 2, 3].map(() => firstValueFrom(http.get(url))));
    const requests = controller.match(url);
    const fail = { status: 401, statusText: 'Expired' };
    requests[0].flush(null, fail);
    requests[1].flush(null, fail);
    controller
      .expectOne('/api/v1/auth/refresh-token')
      .flush({ data: { ...session, accessToken: 'new' } });
    await vi.waitFor(() => expect(store.session()?.accessToken).toBe('new'));
    requests[2].flush(null, fail);
    const retries = controller.match(url);
    expect(retries.length).toBe(3);
    for (const req of retries) {
      expect(req.request.headers.get('Authorization')).toBe('Bearer new');
      req.flush({});
    }
    await results;
    const logout = firstValueFrom(http.post('/api/v1/auth/logout', {}));
    controller.expectOne('/api/v1/auth/logout').flush(null, fail);
    controller
      .expectOne('/api/v1/auth/refresh-token')
      .flush({ data: { ...session, sessionId: 'another-tab' } });
    await expect(logout).rejects.toThrow('Session changed');
    expect(store.session()).toBeNull();
    controller.verify();
  });
});
