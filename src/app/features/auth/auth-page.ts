import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NgOptimizedImage } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  email,
  form,
  FormField,
  hidden,
  maxLength,
  minLength,
  pattern,
  required,
} from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { AuthFacade, Fields, Mode } from './auth-facade';

interface FormLayout {
  heading: string;
  description: string;
  action: string;
  fields: (keyof Fields)[];
}
const layouts: Record<Mode, FormLayout> = {
  login: {
    heading: 'Welcome back',
    description: 'Sign in to your Ecom account.',
    action: 'Sign in',
    fields: ['email', 'password'],
  },
  register: {
    heading: 'Create an account',
    description: 'We’ll email you a code to verify your address.',
    action: 'Create account',
    fields: ['name', 'email', 'password'],
  },
  'verify-email': {
    heading: 'Verify your email',
    description: 'Enter the code from your email and the password you registered with.',
    action: 'Verify email',
    fields: ['token', 'password'],
  },
  'resend-verification': {
    heading: 'Get a new code',
    description: 'Enter your email to request a new verification code.',
    action: 'Send verification code',
    fields: ['email'],
  },
  'forgot-password': {
    heading: 'Forgot password?',
    description: 'Enter your account email to request a password reset code.',
    action: 'Send reset code',
    fields: ['email'],
  },
  'reset-password': {
    heading: 'Reset password',
    description: 'Enter the code from your email and choose a new password.',
    action: 'Reset password',
    fields: ['token', 'password'],
  },
  challenge: {
    heading: 'Two-step verification',
    description: 'Enter the six-digit code from your authenticator app.',
    action: 'Verify and sign in',
    fields: ['code'],
  },
};
const empty: Fields = { email: '', password: '', name: '', token: '', code: '' };

@Component({
  selector: 'app-auth-page',
  imports: [FormField, RouterLink, MatButtonModule, NgOptimizedImage],
  providers: [AuthFacade],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './auth-page.html',
  styleUrl: './auth-page.scss',
})
export class AuthPage {
  protected readonly auth = inject(AuthFacade);
  private readonly initial = inject(ActivatedRoute).snapshot.data['mode'] as Mode;
  protected readonly mode = computed<Mode>(() =>
    this.auth.challenge() ? 'challenge' : this.initial,
  );
  protected readonly layout = computed(() => layouts[this.mode()]);
  protected readonly newPassword = computed(
    () => this.mode() === 'register' || this.mode() === 'reset-password',
  );
  protected readonly labels = {
    email: 'Email address',
    password: 'Password',
    name: 'Full name',
    token: 'Email code',
    code: 'Authenticator code',
  };
  protected readonly autocomplete = {
    email: 'username',
    password: 'current-password',
    name: 'name',
    token: 'one-time-code',
    code: 'one-time-code',
  };
  protected readonly reveal = signal(false);
  private readonly model = signal({ ...empty });
  protected readonly fields = form(this.model, (path) => {
    for (const key of Object.keys(empty) as (keyof Fields)[]) {
      hidden(path[key], () => !this.layout().fields.includes(key));
      required(path[key], { message: 'This field is required.' });
    }
    pattern(path.name, /\S/, { message: 'Enter your name.' });
    maxLength(path.name, 120, { message: 'Use up to 120 characters.' });
    email(path.email, { message: 'Enter a valid email address.' });
    maxLength(path.email, 254, { message: 'Use up to 254 characters.' });
    minLength(path.password, 12, { message: 'Use at least 12 characters.' });
    maxLength(path.password, 128, { message: 'Use up to 128 characters.' });
    pattern(path.token, /^[a-f0-9]{64}$/, {
      message: 'Paste the full 64-character code from your email.',
    });
    pattern(path.code, /^\d{6}$/, { message: 'Enter six digits.' });
  });

  protected async send(event: Event) {
    event.preventDefault();
    if (this.auth.busy()) return;
    this.fields().markAsTouched();
    const invalid = this.layout().fields.find((key) => this.fields[key]().invalid());
    if (invalid) {
      this.fields[invalid]().focusBoundControl();
      return;
    }
    await this.auth.submit(this.mode(), this.model());
    if (!this.auth.error()) {
      this.fields().reset({ ...empty });
      this.reveal.set(false);
    }
  }
  protected restart() {
    this.auth.challenge.set('');
    this.auth.error.set('');
    this.fields().reset({ ...empty });
  }
}
