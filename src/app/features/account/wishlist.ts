import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NgOptimizedImage } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { CustomerService } from '../../core/generated/services/customer.service';
import { AccountActions, ActionStatus, LoadStatus, paged, Pager } from './account-data';

@Component({
  selector: 'app-wishlist',
  imports: [MatButtonModule, NgOptimizedImage, RouterLink, LoadStatus, ActionStatus, Pager],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [AccountActions],
  styleUrl: 'account.scss',
  template: ` <h1>Wishlist</h1>
    <app-action-status />
    <app-load-state [source]="feed.data" />
    @if (feed.data.hasValue()) {
      @for (item of feed.data.value().data; track item.id) {
        <article class="panel" animate.enter="enter">
          <div class="row between">
            <div class="row">
              @if (item.images[0]; as image) {
                <img [ngSrc]="image.url" alt="" width="84" height="84" />
              }
              <h2>
                <a [routerLink]="['/products', item.id]">{{ item.name }}</a>
              </h2>
            </div>
            <button
              matButton
              [disabled]="actions.busy()"
              (click)="remove(item.id)"
              [attr.aria-label]="'Remove ' + item.name + ' from wishlist'"
            >
              Remove
            </button>
          </div>
        </article>
      } @empty {
        <div class="panel">
          <p>Your wishlist is empty.</p>
          <a routerLink="/products">Explore products</a>
        </div>
      }
    }
    <app-pager [feed]="feed" />`,
})
export class Wishlist {
  private readonly api = inject(CustomerService);
  protected readonly actions = inject(AccountActions);
  protected readonly feed = paged((params) => this.api.getWishlist(params));
  protected async remove(productId: string) {
    if (await this.actions.run(this.api.deleteWish({ productId }), 'Removed from your wishlist.'))
      this.feed.reset();
  }
}
