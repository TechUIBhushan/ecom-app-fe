import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { AuthStore } from '../../core/auth/auth-store';
import { CustomerService } from '../../core/generated/services/customer.service';
import { AccountActions, ActionStatus, LoadStatus, paged, Pager } from './account-data';

@Component({
  selector: 'app-sessions',
  imports: [MatButtonModule, DatePipe, LoadStatus, ActionStatus, Pager],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [AccountActions],
  styleUrl: 'account.scss',
  template: ` <h1>Active sessions</h1>
    <app-action-status />
    <app-load-state [source]="feed.data" />
    @if (feed.data.hasValue()) {
      @for (session of feed.data.value().data; track session.id) {
        <article class="panel" animate.enter="enter">
          <h2>{{ session.device }}</h2>
          <p>Last used {{ session.lastUsedAt | date: 'medium' }}</p>
          <p class="muted">Expires {{ session.expiresAt | date: 'medium' }}</p>
          <div>
            @if (auth.session()?.sessionId === session.id) {
              <span class="pill">This session</span>
            } @else {
              <button matButton="outlined" [disabled]="actions.busy()" (click)="revoke(session.id)">
                Revoke session
              </button>
            }
          </div>
        </article>
      } @empty {
        <p class="panel">No active sessions found.</p>
      }
    }
    <app-pager [feed]="feed" />`,
})
export class Sessions {
  protected readonly auth = inject(AuthStore);
  private readonly api = inject(CustomerService);
  protected readonly actions = inject(AccountActions);
  protected readonly feed = paged((params) => this.api.getSessions(params));
  protected async revoke(id: string) {
    if (
      confirm('Sign out this device?') &&
      (await this.actions.run(this.api.revokeSession({ id }), 'Session revoked.'))
    )
      this.feed.reset();
  }
}
