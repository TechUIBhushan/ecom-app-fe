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
import { AddressForm, AddressInput } from '../../shared/address-form';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { CheckoutFacade } from './checkout-facade';

@Component({
  selector: 'app-checkout-page',
  imports: [CurrencyPipe, DatePipe, AddressForm, RouterLink, MatButtonModule],
  providers: [CheckoutFacade],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './checkout-page.html',
  styleUrl: '../cart/commerce.scss',
})
export class CheckoutPage {
  protected readonly checkout = inject(CheckoutFacade);
  protected readonly adding = signal(false);
  private readonly heading = viewChild<ElementRef>('stepHeading');
  constructor() {
    void this.checkout.start();
    afterRenderEffect(() => {
      if (this.checkout.step() > 1) this.heading()?.nativeElement.focus();
    });
  }
  protected async save(address: AddressInput) {
    await this.checkout.save(address);
    if (!this.checkout.error()) this.adding.set(false);
  }
}
