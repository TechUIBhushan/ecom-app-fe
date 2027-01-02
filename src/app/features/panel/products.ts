import { Component, ChangeDetectionStrategy, inject, input, output, signal } from '@angular/core';
import { CurrencyPipe, NgOptimizedImage } from '@angular/common';
import { RouterLink } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { forkJoin, Observable, switchMap } from 'rxjs';
import type { StoreProductsResponse } from '../../core/generated/models';
import type { CreateProduct$Params } from '../../core/generated/fn/panel/create-product';
import type { StoreProducts$Params } from '../../core/generated/fn/panel/store-products';
import { CatalogService } from '../../core/generated/services/catalog.service';
import { AccountActions, ActionStatus, LoadStatus, Pager, paged } from '../account/account-data';
import { StoreContext } from './panel';
import { options } from './options';
import { StockForm } from './stock-form';

type Product = StoreProductsResponse['data'][number];
type Variant = Product['variants'][number];
type Details = CreateProduct$Params['body'];

@Component({
  selector: 'app-product-editor',
  styleUrl: 'panel.scss',
  imports: [MatButtonModule, LoadStatus],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <app-load-state [source]="choices" />
    @if (choices.hasValue()) {
      <form
        (submit)="
          $event.preventDefault();
          saved.emit({
            name: name.value,
            description: description.value,
            taxBps: tax.valueAsNumber,
            categoryId: category.value,
            brandId: brand.value,
          })
        "
      >
        <label
          >Product name<input
            #name
            required
            maxlength="120"
            pattern=".*\\S.*"
            [value]="initial()?.name ?? ''"
        /></label>
        <label
          >Description<textarea
            #description
            required
            maxlength="4000"
            [value]="initial()?.description ?? ''"
          ></textarea>
        </label>
        <div class="grid">
          <label
            >Category<select #category required>
              <option value="">Choose category</option>
              @for (entry of choices.value().categories; track entry.id) {
                <option [value]="entry.id" [selected]="entry.id === initial()?.category">
                  {{ entry.name }}
                </option>
              }
            </select></label
          >
          <label
            >Brand<select #brand required>
              <option value="">Choose brand</option>
              @for (entry of choices.value().brands; track entry.id) {
                <option [value]="entry.id" [selected]="entry.id === initial()?.brand">
                  {{ entry.name }}
                </option>
              }
            </select></label
          >
          <label
            >Tax (basis points)<input
              #tax
              required
              type="number"
              min="0"
              max="10000"
              [value]="initial()?.taxBps ?? 0"
          /></label>
        </div>
        @if (!choices.value().brands.length || !choices.value().categories.length) {
          <p role="status">
            Ask an administrator to add brands and categories before creating products.
          </p>
        }
        <div class="row">
          <button matButton="filled" [disabled]="actions.busy()">Save product</button
          ><button matButton type="button" (click)="cancelled.emit()">Cancel</button>
        </div>
      </form>
    }`,
})
class ProductEditor {
  private readonly api = inject(CatalogService);
  protected readonly actions = inject(AccountActions);
  readonly initial = input<Product>();
  readonly saved = output<Details>();
  readonly cancelled = output<void>();
  protected readonly choices = rxResource({
    stream: () =>
      forkJoin({
        categories: options((p) => this.api.getCategories(p)),
        brands: options((p) => this.api.getBrands(p)),
      }),
  });
}

function fileContent(file: File) {
  return new Observable<string>((observer) => {
    const reader = new FileReader();
    reader.onload = () => {
      observer.next(String(reader.result).split(',')[1]);
      observer.complete();
    };
    reader.onerror = () => observer.error(reader.error);
    reader.readAsDataURL(file);
    return () => reader.abort();
  });
}

@Component({
  selector: 'app-store-product',
  styleUrl: 'panel.scss',
  imports: [
    ProductEditor,
    ActionStatus,
    MatButtonModule,
    CurrencyPipe,
    NgOptimizedImage,
    RouterLink,
    StockForm,
  ],
  providers: [AccountActions],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: 'product.html',
})
class StoreProduct {
  readonly product = input.required<Product>();
  readonly changed = output<void>();
  protected readonly store = inject(StoreContext);
  protected readonly actions = inject(AccountActions);
  protected readonly editing = signal(false);
  protected readonly adjusting = signal('');
  protected readonly variant = signal<Variant | null | undefined>(undefined);
  private get params() {
    return { id: this.product().id, storeId: this.store.id() };
  }
  private async mutate(request: Observable<unknown>, message: string) {
    if (await this.actions.run(request, message)) {
      this.editing.set(false);
      this.variant.set(undefined);
      this.changed.emit();
      return true;
    }
    return false;
  }
  protected edit(body: Details) {
    return this.mutate(this.store.api.editProduct({ ...this.params, body }), 'Product updated.');
  }
  protected archive() {
    if (confirm('Archive this product and all its variants?'))
      void this.mutate(this.store.api.archiveProduct(this.params), 'Product archived.');
  }
  protected saveVariant(sku: string, label: string, price: number) {
    const body = { sku, label, price: Math.round(price * 100) };
    const variantId = this.variant()?.id;
    const request = variantId
      ? this.store.api.editVariant({ ...this.params, variantId, body })
      : this.store.api.addVariant({ ...this.params, body });
    return this.mutate(request, 'Variant saved.');
  }
  protected removeVariant(variantId: string) {
    if (confirm('Archive this variant?'))
      void this.mutate(
        this.store.api.archiveVariant({ ...this.params, variantId }),
        'Variant archived.',
      );
  }
  protected async upload(file: File | undefined, alt: string, form: HTMLFormElement) {
    if (!file || file.size > 2097152 || !file.size) {
      this.actions.error.set('Choose a non-empty image up to 2 MiB.');
      return;
    }
    const params = this.params;
    const request = fileContent(file).pipe(
      switchMap((content) => this.store.api.uploadImage({ ...params, body: { content, alt } })),
    );
    if (await this.mutate(request, 'Image uploaded.')) form.reset();
  }
  protected removeImage(imageId: string) {
    if (confirm('Remove this image?'))
      void this.mutate(this.store.api.deleteImage({ ...this.params, imageId }), 'Image removed.');
  }
}

@Component({
  selector: 'app-store-products',
  styleUrl: 'panel.scss',
  imports: [ProductEditor, StoreProduct, ActionStatus, LoadStatus, Pager, MatButtonModule],
  providers: [AccountActions],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <div class="row between">
      <h1>Products</h1>
      @if (store.manage()) {
        <button matButton="filled" (click)="creating.set(true)">New product</button>
      }
    </div>
    @if (creating() && store.manage()) {
      <section class="panel">
        <h2>Create product</h2>
        <app-product-editor (saved)="create($event)" (cancelled)="creating.set(false)" />
      </section>
    }
    <app-action-status />
    <form class="row" (submit)="$event.preventDefault(); filter(search.value, sort.value)">
      <label
        >Search this store<input #search type="search" maxlength="100" [value]="query()"
      /></label>
      <label
        >Sort by<select #sort [value]="sorting()">
          <option value="-createdAt">Newest first</option>
          <option value="createdAt">Oldest first</option>
          <option value="name">Name A–Z</option>
          <option value="-name">Name Z–A</option>
        </select></label
      >
      <button matButton="outlined">Apply</button>
    </form>
    <app-load-state [source]="feed.data" />
    @if (feed.data.hasValue()) {
      @for (item of feed.data.value().data; track item.id) {
        <app-store-product [product]="item" (changed)="feed.data.reload()" />
      } @empty {
        <div class="panel"><p>No products found.</p></div>
      }
    }
    <app-pager [feed]="feed" />`,
})
export class Products {
  protected readonly store = inject(StoreContext);
  private readonly actions = inject(AccountActions);
  protected readonly creating = signal(false);
  protected readonly query = signal('');
  protected readonly sorting = signal<StoreProducts$Params['sort']>('-createdAt');
  protected readonly feed = paged((p) =>
    this.store.api.storeProducts({
      ...p,
      storeId: this.store.id(),
      q: this.query() || undefined,
      sort: this.sorting(),
    }),
  );
  protected filter(q: string, sort: string) {
    this.query.set(q.trim());
    this.sorting.set(
      sort === 'name' || sort === '-name' || sort === 'createdAt' ? sort : '-createdAt',
    );
    this.feed.reset();
  }
  protected async create(body: Details) {
    if (
      await this.actions.run(
        this.store.api.createProduct({ storeId: this.store.id(), body }),
        'Product created. Add variants to start stocking it.',
      )
    ) {
      this.creating.set(false);
      this.filter('', '-createdAt');
    }
  }
}
