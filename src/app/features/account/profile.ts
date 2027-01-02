import { ChangeDetectionStrategy, Component, inject, linkedSignal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { form, FormField, pattern, maxLength, required } from '@angular/forms/signals';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { tap, timeout } from 'rxjs';
import { AccessDirective } from '../../core/auth/access';
import { AuthStore } from '../../core/auth/auth-store';
import { CustomerService } from '../../core/generated/services/customer.service';
import { AccountActions, ActionStatus, LoadStatus } from './account-data';

@Component({
  selector: 'app-profile',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormField, AccessDirective, DatePipe, LoadStatus, ActionStatus, MatButtonModule],
  providers: [AccountActions],
  styleUrl: 'account.scss',
  template: `
    <h1>My account</h1>
    <app-load-state [source]="profile" />
    @if (profile.hasValue()) {
      @let user = profile.value().data;
      <article class="panel" animate.enter="enter">
        <div class="row between">
          <h2>{{ user.name }}</h2>
          @if (user.verifiedAt) {
            <span class="pill">Verified email</span>
          }
        </div>
        <p>{{ user.email }}</p>
        <small>User ID · {{ user.id }}</small>
        <p class="muted">
          Member since {{ user.createdAt | date: 'MMM y' }} · Two-factor authentication
          {{ user.twoFactorEnabled ? 'on' : 'off' }}
        </p>
        <form novalidate (submit)="$event.preventDefault(); save()">
          <label
            >Display name
            <input
              [formField]="editor.name"
              autocomplete="name"
              aria-describedby="name-help"
              [attr.aria-invalid]="editor.name().touched() && editor.name().invalid()"
            />
            <small id="name-help">
              @if (editor.name().touched() && editor.name().invalid()) {
                Enter a name of up to 120 characters.
              }
            </small></label
          >
          <div>
            <button matButton="filled" [disabled]="actions.busy()" type="submit">
              Save profile
            </button>
          </div>
        </form>
        <app-action-status />
      </article>
      @if (user.roles.length) {
        <p>Roles · {{ user.roles.join(', ') }}</p>
      }
      <details [appAccess]="{ permission: 'access.read' }">
        <summary>Account permissions</summary>
        <ul>
          @for (permission of store.user()?.permissions; track permission) {
            <li>{{ permission }}</li>
          }
        </ul>
      </details>
    }
  `,
})
export class Profile {
  protected readonly store = inject(AuthStore);
  private readonly api = inject(CustomerService);
  protected readonly actions = inject(AccountActions);
  protected readonly profile = rxResource({
    stream: () => this.api.getProfile().pipe(timeout(15000)),
  });
  private readonly draft = linkedSignal(() => ({
    name: this.profile.hasValue() ? this.profile.value().data.name : '',
  }));
  protected readonly editor = form(this.draft, (path) => {
    required(path.name);
    pattern(path.name, /\S/);
    maxLength(path.name, 120);
  });
  protected save() {
    const name = this.editor.name();
    if (name.invalid() || !name.value().trim()) {
      name.markAsTouched();
      name.focusBoundControl();
      return;
    }
    const sessionId = this.store.session()?.sessionId;
    return this.actions.run(
      this.api.updateProfile({ body: { name: name.value().trim() } }).pipe(
        tap((response) => {
          const current = this.store.session();
          if (current && current.sessionId === sessionId) {
            this.store.setSession({
              ...current,
              user: { ...current.user, name: response.data.name },
            });
            this.profile.set(response);
          }
        }),
      ),
      'Profile saved.',
    );
  }
}
