import { ChangeDetectionStrategy, Component, input, output, linkedSignal } from '@angular/core';
import { form, FormField, pattern, maxLength, required } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import type { PostReview$Params } from '../../core/generated/fn/customer/post-review';

export type ReviewInput = PostReview$Params['body'];
@Component({
  selector: 'app-review-form',
  imports: [MatButtonModule, FormField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: 'account.scss',
  template: ` <form novalidate (submit)="$event.preventDefault(); submit()">
    <label
      >Rating
      <select
        [formField]="editor.rating"
        aria-describedby="rating-error"
        [attr.aria-invalid]="editor.rating().touched() && editor.rating().invalid()"
      >
        <option value="">Select a rating</option>
        <option value="5">5 stars</option>
        <option value="4">4 stars</option>
        <option value="3">3 stars</option>
        <option value="2">2 stars</option>
        <option value="1">1 star</option>
      </select>
      <small id="rating-error">
        @if (editor.rating().touched() && editor.rating().invalid()) {
          Select your rating.
        }
      </small>
    </label>
    <label
      >Your review
      <textarea
        [formField]="editor.body"
        aria-describedby="body-error"
        [attr.aria-invalid]="editor.body().touched() && editor.body().invalid()"
      ></textarea>
      <small id="body-error">
        @if (editor.body().touched() && editor.body().invalid()) {
          Enter up to 2,000 characters about your purchase.
        }
      </small></label
    >
    <div>
      <button matButton="filled" [disabled]="busy()" type="submit">
        {{ initial() ? 'Save review' : 'Post review' }}
      </button>
    </div>
  </form>`,
})
export class ReviewForm {
  readonly busy = input.required<boolean>();
  readonly initial = input<ReviewInput>();
  readonly submitted = output<ReviewInput>();
  private readonly draft = linkedSignal(() => ({
    rating: this.initial()?.rating.toString() ?? '',
    body: this.initial()?.body ?? '',
  }));
  protected readonly editor = form(this.draft, (path) => {
    required(path.rating);
    required(path.body);
    pattern(path.body, /\S/);
    maxLength(path.body, 2000);
  });
  protected submit() {
    if (this.editor().invalid()) {
      this.editor.rating().markAsTouched();
      this.editor.body().markAsTouched();
      (this.editor.rating().invalid()
        ? this.editor.rating()
        : this.editor.body()
      ).focusBoundControl();
      return;
    }
    const { rating, body } = this.draft();
    this.submitted.emit({ rating: Number(rating), body: body.trim() });
  }
}
