import { ProductReviews } from '../account/product-reviews';
import { WishButton } from '../account/wish-button';
import { CartStore } from '../cart/cart-store';
import { AuthStore } from '../../core/auth/auth-store';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { CurrencyPipe, NgOptimizedImage } from '@angular/common';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { animate } from 'motion/mini';
import { CatalogStore, Product } from './catalog-store';

@Component({
  selector: 'app-product-image',
  imports: [NgOptimizedImage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (image(); as photo) {
      <img
        [ngSrc]="photo.url"
        fill
        [sizes]="sizes()"
        [priority]="priority()"
        [alt]="photo.alt || product().name"
        (error)="failed.set(photo.id)"
      />
    } @else {
      <span>Image unavailable</span>
    }
  `,
  styles: `
    :host {
      position: relative;
      display: grid;
      place-items: center;
      aspect-ratio: 1;
      overflow: hidden;
      border-radius: 1rem;
      background: var(--surface);
      color: var(--muted);
    }
    img {
      object-fit: contain;
      background: #f4ede4;
    }
  `,
})
export class ProductImage {
  readonly product = input.required<Product>();
  readonly sizes = input.required<string>();
  readonly priority = input(false);
  readonly index = input(0);
  protected readonly failed = signal('');
  protected readonly image = computed(() => {
    const photo = this.product().images[this.index()];
    return photo?.id === this.failed() ? undefined : photo;
  });
}
@Component({
  selector: 'app-catalog-page',
  imports: [
    ProductReviews,
    WishButton,
    ProductImage,
    RouterLink,
    MatButtonModule,
    NgOptimizedImage,
    CurrencyPipe,
  ],
  providers: [CatalogStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './catalog-page.html',
  styleUrl: './catalog-page.scss',
})
export class CatalogPage {
  protected readonly cart = inject(CartStore);
  protected readonly auth = inject(AuthStore);
  protected readonly catalog = inject(CatalogStore);
  private readonly router = inject(Router);
  protected readonly selected = linkedSignal(() => this.catalog.data()?.product?.variants?.[0]);
  protected readonly imageIndex = linkedSignal({
    source: () => this.catalog.data()?.product,
    computation: () => 0,
  });
  protected readonly cards = computed(() => {
    const data = this.catalog.data();
    return data?.items.map((product) => {
      const variants = product.variants ?? [];
      return {
        product,
        shop: data.shop ?? data.stores.find((shop) => shop.id === product.store),
        price: variants.length ? Math.min(...variants.map((row) => row.price)) : null,
        available: variants.some((row) => row.inStock),
        onlyVariant: variants.length === 1 ? variants[0] : undefined,
      };
    });
  });
  constructor() {
    this.catalog.load();
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (event instanceof NavigationEnd && this.lastUrl !== event.urlAfterRedirects) {
        this.lastUrl = event.urlAfterRedirects;
        this.catalog.load();
      }
    });
  }
  private lastUrl = this.router.currentNavigation()?.finalUrl?.toString() ?? this.router.url;
  protected reveal(element: HTMLElement, index: number) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    animate(
      element,
      { opacity: [0, 1], transform: ['translateY(5px)', 'translateY(0)'] },
      { duration: 0.18, delay: Math.min(index, 6) * 0.02 },
    );
  }
  protected async add(variantId: string, event: Event) {
    const button = event.currentTarget as HTMLElement;
    if (
      (await this.cart.add(variantId)) &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      animate(button, { scale: [1, 1.04, 1] }, { duration: 0.22 });
    }
  }
  protected filter(key: string, value: string) {
    void this.router.navigate([], {
      queryParams: { [key]: value || null, cursor: null },
      queryParamsHandling: 'merge',
    });
  }
}
