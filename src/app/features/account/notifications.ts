import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { CustomerService } from '../../core/generated/services/customer.service';
import { AccountActions, ActionStatus, LoadStatus, paged, Pager } from './account-data';

@Component({
  selector: 'app-notifications',
  imports: [MatButtonModule, DatePipe, LoadStatus, ActionStatus, Pager],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [AccountActions],
  styleUrl: 'account.scss',
  template: ` <h1>Notifications</h1>
    <div class="row between">
      <label class="row"
        ><input
          type="checkbox"
          [checked]="unread()"
          (change)="unread.set(!unread()); feed.reset()"
        />Unread only</label
      >
      <button matButton="outlined" [disabled]="actions.busy()" (click)="mark()">
        Mark all as read
      </button>
    </div>
    <app-action-status />
    <app-load-state [source]="feed.data" />
    @if (feed.data.hasValue()) {
      @for (note of feed.data.value().data; track note.id) {
        <article class="panel" animate.enter="enter">
          <div class="row between">
            <time [attr.datetime]="note.createdAt">{{ note.createdAt | date: 'medium' }}</time>
            @if (!note.readAt) {
              <span class="pill">Unread</span>
            }
          </div>
          <p>{{ note.message }}</p>
          @if (!note.readAt) {
            <div>
              <button matButton [disabled]="actions.busy()" (click)="mark(note.id)">
                Mark as read
              </button>
            </div>
          }
        </article>
      } @empty {
        <p class="panel">{{ unread() ? 'You’re all caught up.' : 'No notifications yet.' }}</p>
      }
    }
    <app-pager [feed]="feed" />`,
})
export class Notifications {
  private readonly api = inject(CustomerService);
  protected readonly actions = inject(AccountActions);
  protected readonly unread = signal(false);
  protected readonly feed = paged((params) =>
    this.api.getNotifications({ ...params, unread: this.unread() ? 'true' : undefined }),
  );
  protected async mark(id?: string) {
    if (
      await this.actions.run(
        id ? this.api.readNotification({ id }) : this.api.readAll(),
        id ? 'Notification read.' : 'All notifications read.',
      )
    ) {
      if (this.unread()) this.feed.reset();
      else this.feed.data.reload();
    }
  }
}
