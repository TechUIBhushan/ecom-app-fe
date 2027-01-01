import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { CustomerService } from '../../core/generated/services/customer.service';
import { AccountActions, ActionStatus } from './account-data';
@Component({
  selector: 'app-wish-button',
  imports: [RouterLink, MatButtonModule, ActionStatus],
  providers: [AccountActions],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<button
      matButton="outlined"
      [disabled]="actions.busy() || !!actions.success()"
      (click)="save()"
    >
      Save to wishlist
    </button>
    <app-action-status />
    @if (actions.error() || actions.success()) {
      <a routerLink="/account/wishlist">View wishlist</a>
    }`,
})
export class WishButton {
  readonly productId = input.required<string>();
  private readonly api = inject(CustomerService);
  protected readonly actions = inject(AccountActions);
  protected save() {
    return this.actions.run(
      this.api.saveWish({ body: { productId: this.productId() } }),
      'Saved to your wishlist.',
    );
  }
}
