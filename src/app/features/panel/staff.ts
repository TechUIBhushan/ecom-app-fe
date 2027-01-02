import { Component, ChangeDetectionStrategy, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { StoreContext } from './panel';
import { AccountActions, ActionStatus, LoadStatus, Pager, paged } from '../account/account-data';

type Role = 'MANAGER' | 'CLERK';
@Component({
  selector: 'app-staff',
  imports: [MatButtonModule, ActionStatus, LoadStatus, Pager],
  providers: [AccountActions],
  styleUrl: 'panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <h1>Staff</h1>
    @if (store.writable()) {
      <form
        class="panel"
        #invite
        (submit)="$event.preventDefault(); add(user.value, role.value, invite)"
      >
        <h2>Add a verified user</h2>
        <p class="muted">
          Clerks can fulfill orders and view products, stock and returns. Managers also manage the
          catalog, inventory, returns and coupons.
        </p>
        <div class="grid">
          <label
            >User ID<input
              #user
              required
              pattern="[0-9a-fA-F]{24}"
              title="Enter the 24-character user ID from My account"
              aria-describedby="user-hint"
          /></label>
          <label
            >Access<select #role>
              <option value="CLERK">Clerk</option>
              <option value="MANAGER">Manager</option>
            </select></label
          >
        </div>
        <small id="user-hint">Find the 24-character ID on the user’s profile.</small>
        <div><button matButton="filled" [disabled]="actions.busy()">Add staff</button></div>
      </form>
    }
    <app-action-status />
    <label
      >Filter by role<select #filter (change)="filterBy(filter.value)">
        <option value="">All roles</option>
        <option value="CLERK">Clerk</option>
        <option value="MANAGER">Manager</option>
      </select></label
    >
    <app-load-state [source]="feed.data" />
    @if (feed.data.hasValue()) {
      @for (member of feed.data.value().data; track member.id) {
        <article class="panel">
          <div class="row between">
            <h2>{{ member.user }}</h2>
            <span class="pill">{{ member.role }}</span>
          </div>
          @if (store.writable()) {
            <div class="row">
              <button
                matButton="outlined"
                [disabled]="actions.busy()"
                (click)="change(member.user, member.role === 'CLERK' ? 'MANAGER' : 'CLERK')"
              >
                Make {{ member.role === 'CLERK' ? 'manager' : 'clerk' }}
              </button>
              <button
                matButton
                class="danger"
                [disabled]="actions.busy()"
                (click)="remove(member.user)"
              >
                Remove staff
              </button>
            </div>
          }
        </article>
      } @empty {
        <p>No staff members match this list.</p>
      }
    }
    <app-pager [feed]="feed" />`,
})
export class Staff {
  protected readonly store = inject(StoreContext);
  protected readonly actions = inject(AccountActions);
  private readonly role = signal<Role | undefined>(undefined);
  protected readonly feed = paged((p) =>
    this.store.api.members({ ...p, storeId: this.store.id(), role: this.role() }),
  );
  protected filterBy(role: string) {
    this.role.set(role === 'MANAGER' || role === 'CLERK' ? role : undefined);
    this.feed.reset();
  }
  protected async add(userId: string, role: string, form: HTMLFormElement) {
    if (
      await this.actions.run(
        this.store.api.addMember({
          storeId: this.store.id(),
          body: { userId, role: role === 'MANAGER' ? 'MANAGER' : 'CLERK' },
        }),
        'Staff member added.',
      )
    ) {
      form.reset();
      this.feed.reset();
    }
  }
  protected async change(userId: string, role: Role) {
    if (
      confirm('Change this user’s role to ' + role + '?') &&
      (await this.actions.run(
        this.store.api.editMember({ storeId: this.store.id(), userId, body: { role } }),
        'Role updated.',
      ))
    )
      this.feed.reset();
  }
  protected async remove(userId: string) {
    if (
      confirm('Remove this user’s store access?') &&
      (await this.actions.run(
        this.store.api.removeMember({ storeId: this.store.id(), userId }),
        'Access removed.',
      ))
    )
      this.feed.reset();
  }
}
