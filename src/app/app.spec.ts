import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { StatusPage } from './features/status/status-page';
import { StatusFacade } from './features/status/status-facade';

describe('System status', () => {
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), StatusFacade],
    });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('shows separate outcomes and allows recovery after an unavailable dependency', async () => {
    const fixture = TestBed.createComponent(StatusPage);
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    const refresh = page.querySelector('button')!;
    expect(refresh.getAttribute('aria-disabled')).toBe('true');
    http.expectOne('/api/v1/health').flush({ data: { status: 'UP' } });
    http.expectOne('/api/v1/ready').flush(null, { status: 503, statusText: 'Unavailable' });
    await fixture.whenStable();
    expect(page.textContent).toContain('Partial service disruption');
    expect(refresh.disabled).toBe(false);
    refresh.click();
    http.expectOne('/api/v1/health').flush({ data: { status: 'UP' } });
    http.expectOne('/api/v1/ready').flush({ data: { status: 'READY' } });
    await fixture.whenStable();
    expect(page.textContent).toContain('All systems operational');
  });

  it('cancels superseded checks and rejects empty payloads', () => {
    const facade = TestBed.inject(StatusFacade);
    facade.refresh();
    const previous = http.match(() => true);
    facade.refresh();
    expect(previous.every((req) => req.cancelled)).toBe(true);
    for (const req of http.match(() => true)) req.flush(null);
    expect(facade.summary()).toBe('Unable to reach services');
  });
});
