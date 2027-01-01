import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { DatePipe, TitleCasePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { CustomerService } from '../../core/generated/services/customer.service';
import { AccountActions, ActionStatus, LoadStatus, paged, Pager } from './account-data';
import { ReviewForm, ReviewInput } from './review-form';

@Component({
  selector: 'app-reviews',
  imports: [
    MatButtonModule,
    RouterLink,
    DatePipe,
    TitleCasePipe,
    LoadStatus,
    ActionStatus,
    Pager,
    ReviewForm,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [AccountActions],
  styleUrl: 'account.scss',
  template: ` <h1>My reviews</h1>
    <app-action-status />
    <app-load-state [source]="feed.data" />
    @if (feed.data.hasValue()) {
      @for (item of feed.data.value().data; track item.id) {
        <article class="panel" animate.enter="enter">
          <div class="row between">
            <h2>
              <a [routerLink]="['/products', item.product]">{{
                item.productName || item.product
              }}</a>
            </h2>
            <span class="pill">{{ item.status | titlecase }}</span>
          </div>
          <p>{{ item.rating }} / 5 · {{ item.createdAt | date: 'mediumDate' }}</p>
          @if (editing() === item.id) {
            <app-review-form
              [busy]="actions.busy()"
              [initial]="item"
              (submitted)="save(item.id, $event)"
            />
            <div>
              <button matButton (click)="editing.set('')" [disabled]="actions.busy()">
                Cancel
              </button>
            </div>
          } @else {
            <p>{{ item.body }}</p>
            <div class="row">
              <button
                matButton="outlined"
                [disabled]="actions.busy()"
                (click)="editing.set(item.id)"
              >
                Edit review
              </button>
              <button matButton [disabled]="actions.busy()" (click)="remove(item.id)">
                Delete review
              </button>
            </div>
          }
        </article>
      } @empty {
        <div class="panel">
          <p>
            You can review products after delivery. Open a product from your orders to write a
            review.
          </p>
          <a routerLink="/account/orders">View orders</a>
        </div>
      }
    }
    <app-pager [feed]="feed" />`,
})
export class Reviews {
  private readonly api = inject(CustomerService);
  protected readonly actions = inject(AccountActions);
  protected readonly feed = paged((params) => this.api.getMyReviews(params));
  protected readonly editing = signal('');
  protected async save(id: string, body: ReviewInput) {
    if (await this.actions.run(this.api.updateReview({ id, body }), 'Review updated.')) {
      this.editing.set('');
      this.feed.data.reload();
    }
  }
  protected async remove(id: string) {
    if (
      confirm('Delete this review?') &&
      (await this.actions.run(this.api.deleteReview({ id }), 'Review deleted.'))
    )
      this.feed.reset();
  }
}
