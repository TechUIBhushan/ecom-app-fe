import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { firstValueFrom } from 'rxjs';
import { AccessDirective } from '../../core/auth/access';
import { AuthStore } from '../../core/auth/auth-store';
import { AuthService } from '../../core/generated/services/auth.service';

@Component({
  selector: 'app-account',
  imports: [MatButtonModule, AccessDirective, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <section class="panel">
    <h1>My account</h1>
    @if (store.user(); as user) {
      <h2>{{ user.name }}</h2>
      <p>{{ user.email }}</p>
      @if (user.roles.length) {
        <p>Roles · {{ user.roles.join(', ') }}</p>
      }
      <details [appAccess]="{ permission: 'access.read' }">
        <summary>Account permissions</summary>
        <ul>
          @for (permission of user.permissions; track permission) {
            <li>{{ permission }}</li>
          }
        </ul>
      </details>
      @if (failed()) {
        <p role="alert">Could not sign out. Check your connection and try again.</p>
      }
      <button matButton="filled" [disabled]="busy()" (click)="logout()">Sign out</button>
    } @else {
      <p>Your session ended. <a routerLink="/login">Sign in</a></p>
    }
  </section>`,
  styles: `
    section {
      max-width: 36rem;
      margin: auto;
      padding: var(--gutter);
      overflow-wrap: anywhere;
    }
    :host {
      display: block;
      padding-inline: var(--gutter);
    }
    h2,
    p,
    button,
    details {
      margin-top: 1rem;
    }
    summary {
      cursor: pointer;
    }
  `,
})
export class Account {
  protected readonly store = inject(AuthStore);
  private readonly api = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly busy = signal(false);
  protected readonly failed = signal(false);
  protected async logout() {
    this.busy.set(true);
    this.failed.set(false);
    try {
      await firstValueFrom(this.api.postLogout());
      this.store.setSession(null);
      await this.router.navigateByUrl('/login');
    } catch {
      this.failed.set(true);
    } finally {
      this.busy.set(false);
    }
  }
}
