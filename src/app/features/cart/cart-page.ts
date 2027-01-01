import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { CurrencyPipe, NgOptimizedImage } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { CartStore } from './cart-store';

@Component({
  selector: 'app-cart-page',
  imports: [CurrencyPipe, NgOptimizedImage, RouterLink, MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cart-page.html',
  styleUrl: './commerce.scss',
})
export class CartPage {
  protected readonly store = inject(CartStore);
  protected readonly totals = computed(() =>
    this.store.bag()?.stores.reduce(
      (all, store) => ({
        subtotal: all.subtotal + store.subtotal,
        tax: all.tax + store.tax,
        shipping: all.shipping + store.shipping,
        discount: all.discount + store.discount,
      }),
      { subtotal: 0, tax: 0, shipping: 0, discount: 0 },
    ),
  );
  constructor() {
    void this.store.read();
  }
}
