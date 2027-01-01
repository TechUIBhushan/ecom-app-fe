import {
  ChangeDetectionStrategy,
  Component,
  afterRenderEffect,
  inject,
  signal,
  viewChild,
  ElementRef,
} from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormField, form, maxLength, pattern, required } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { CheckoutFacade } from './checkout-facade';

@Component({
  selector: 'app-checkout-page',
  imports: [CurrencyPipe, DatePipe, FormField, RouterLink, MatButtonModule],
  providers: [CheckoutFacade],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './checkout-page.html',
  styleUrl: '../cart/commerce.scss',
})
export class CheckoutPage {
  protected readonly checkout = inject(CheckoutFacade);
  protected readonly adding = signal(false);
  private readonly heading = viewChild<ElementRef>('stepHeading');
  private readonly address = signal({
    recipient: '',
    phone: '',
    line1: '',
    line2: '',
    city: '',
    region: '',
    postalCode: '',
    country: 'IN',
  });
  protected readonly fields = [
    { key: 'recipient', label: 'Full name', autocomplete: 'name', max: 120 },
    { key: 'phone', label: 'Phone', autocomplete: 'tel', max: 24 },
    { key: 'line1', label: 'Address line 1', autocomplete: 'address-line1', max: 200 },
    { key: 'line2', label: 'Address line 2 (optional)', autocomplete: 'address-line2', max: 200 },
    { key: 'city', label: 'City', autocomplete: 'address-level2', max: 120 },
    { key: 'region', label: 'State or region', autocomplete: 'address-level1', max: 120 },
    { key: 'postalCode', label: 'Postal code', autocomplete: 'postal-code', max: 16 },
    { key: 'country', label: 'Country code', autocomplete: 'country', max: 2 },
  ] as const;
  protected readonly addressForm = form(this.address, (path) => {
    for (const { key, max, label } of this.fields) {
      maxLength(path[key], max, { message: 'Use ' + max + ' characters or fewer.' });
      if (key !== 'line2') {
        required(path[key], { message: 'Enter ' + label.toLowerCase() + '.' });
        pattern(path[key], /\S/, { message: 'Enter ' + label.toLowerCase() + '.' });
      }
    }
    pattern(path.country, /^[A-Za-z]{2}$/, { message: 'Use a two-letter country code.' });
  });
  constructor() {
    void this.checkout.start();
    afterRenderEffect(() => {
      if (this.checkout.step() > 1) this.heading()?.nativeElement.focus();
    });
  }
  protected async save() {
    if (this.addressForm().invalid()) {
      for (const { key } of this.fields) this.addressForm[key]().markAsTouched();
      return;
    }
    await this.checkout.save(this.address());
    if (!this.checkout.error()) this.adding.set(false);
  }
}
