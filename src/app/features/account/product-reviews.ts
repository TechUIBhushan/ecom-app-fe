import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { CustomerService } from '../../core/generated/services/customer.service';
import { AuthStore } from '../../core/auth/auth-store';
import { AccountActions, ActionStatus, LoadStatus, paged, Pager } from './account-data';
import { ReviewForm, ReviewInput } from './review-form';

@Component({
  selector: 'app-product-reviews',
  imports: [MatButtonModule, RouterLink, DatePipe, LoadStatus, ActionStatus, Pager, ReviewForm],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [AccountActions],
  styleUrl: 'account.scss',
  template: ` <h2>Customer reviews</h2>
    @if (auth.user()) {
      <div class="row">
        <button
          matButton="outlined"
          [disabled]="actions.busy()"
          [attr.aria-expanded]="writing()"
          (click)="writing.set(!writing())"
        >
          {{ writing() ? 'Cancel' : 'Write a review' }}
        </button>
        <a routerLink="/account/reviews">My reviews</a>
      </div>
      @if (writing()) {
        <div class="panel">
          <p>Reviews are open to customers after delivery.</p>
          <app-review-form [busy]="actions.busy()" (submitted)="post($event)" />
        </div>
      }
      <app-action-status />
    } @else {
      <a routerLink="/login" [queryParams]="{ next: '/products/' + productId() }"
        >Sign in to review your purchase</a
      >
    }
    <app-load-state [source]="feed.data" />
    @if (feed.data.hasValue()) {
      @for (item of feed.data.value().data; track item.id) {
        <article class="panel" animate.enter="enter">
          <div class="row between">
            <h3>{{ item.rating }} out of 5 stars</h3>
            <time [attr.datetime]="item.createdAt">{{ item.createdAt | date: 'mediumDate' }}</time>
          </div>
          <p>{{ item.body }}</p>
        </article>
      } @empty {
        <p>No reviews yet.</p>
      }
    }
    <app-pager [feed]="feed" />`,
})
export class ProductReviews {
  readonly productId = input.required<string>();
  protected readonly auth = inject(AuthStore);
  private readonly api = inject(CustomerService);
  protected readonly actions = inject(AccountActions);
  protected readonly writing = signal(false);
  protected readonly feed = paged((params) =>
    this.api.getProductReviews({ ...params, id: this.productId() }),
  );
  protected async post(body: ReviewInput) {
    if (
      await this.actions.run(
        this.api.postReview({ id: this.productId(), body }),
        'Review submitted.',
      )
    ) {
      this.writing.set(false);
      this.feed.reset();
    }
  }
}
