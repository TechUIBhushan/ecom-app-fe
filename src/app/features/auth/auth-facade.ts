import { inject, Injectable, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthStore } from '../../core/auth/auth-store';
import { AuthService } from '../../core/generated/services/auth.service';
import { SessionManager } from '../../core/auth/session-manager';

export type Mode =
  | 'login'
  | 'register'
  | 'verify-email'
  | 'forgot-password'
  | 'reset-password'
  | 'resend-verification'
  | 'challenge';
export interface Fields {
  name: string;
  email: string;
  password: string;
  token: string;
  code: string;
}

function errorMessage(error: unknown) {
  if (error instanceof HttpErrorResponse) {
    // Generated operations with a 204 response receive error bodies as text.
    let body = error.error;
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch {
        body = null;
      }
    }
    switch (body?.error?.code) {
      case 'INVALID_CREDENTIALS':
        return 'Check your email and password and try again.';
      case 'VERIFY_EMAIL_FIRST':
        return 'Verify your email before signing in.';
      case 'INVALID_CODE':
        return 'Check the code in your authenticator app.';
      case 'INVALID_TOKEN':
        return 'This code is invalid or expired. Request a new one.';
    }
    switch (error.status) {
      case 409:
        return 'There was a conflict with the account. Try signing in again.';
      case 429:
        return 'Too many attempts. Wait a few minutes and try again.';
      case 422:
        return 'Check the information you entered.';
      case 0:
        return 'Check your internet connection and try again.';
    }
  }
  return 'The service is unavailable. Please try again.';
}

@Injectable()
export class AuthFacade {
  private readonly api = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly store = inject(AuthStore);
  private readonly manager = inject(SessionManager);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly success = signal('');
  readonly challenge = signal('');

  async submit(mode: Mode, input: Fields) {
    if (this.busy()) return;
    this.error.set('');
    this.busy.set(true);
    try {
      await this.perform(mode, input);
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  private destination() {
    const next = this.route.snapshot.queryParamMap.get('next');
    return next &&
      /^\/(cart|checkout|account(?:\/(?:addresses|notifications|sessions|wishlist|reviews|returns|orders(?:\/[a-f0-9]{24}(?:\/invoice)?)?))?|products\/[a-f0-9]{24}|payment\/[a-f0-9]{24})$/.test(
        next,
      )
      ? next
      : '/account';
  }

  private async perform(mode: Mode, { email, password, name, token, code }: Fields) {
    switch (mode) {
      case 'login': {
        await this.manager.restore();
        const { data } = await firstValueFrom(this.api.postLogin({ body: { email, password } }));
        if ('challengeToken' in data) {
          this.challenge.set(data.challengeToken);
          return;
        }
        this.store.setSession(data);
        await this.router.navigateByUrl(this.destination());
        return;
      }
      case 'challenge': {
        const { data } = await firstValueFrom(
          this.api.postTwoFactorVerify({ body: { code, challengeToken: this.challenge() } }),
        );
        if (!('accessToken' in data)) throw new Error('Missing session');
        this.store.setSession(data);
        await this.router.navigateByUrl(this.destination());
        return;
      }
      case 'register':
        await firstValueFrom(this.api.postRegister({ body: { name, email, password } }));
        await this.router.navigateByUrl('/verify-email');
        return;
      case 'verify-email':
        await firstValueFrom(this.api.postVerifyEmail({ body: { token, password } }));
        this.success.set('Email verified. You can now sign in.');
        return;
      case 'forgot-password':
        await firstValueFrom(this.api.postForgotPassword({ body: { email } }));
        this.success.set('If the email is registered, a reset code is on its way.');
        return;
      case 'resend-verification':
        await firstValueFrom(this.api.postResendVerification({ body: { email } }));
        this.success.set('If verification is needed, a new code is on its way.');
        return;
      case 'reset-password':
        await firstValueFrom(
          this.api.postResetPassword({ body: { token, newPassword: password } }),
        );
        this.success.set('Password reset. Sign in with your new password.');
    }
  }
}
