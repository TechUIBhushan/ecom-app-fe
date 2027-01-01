import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { timeout } from 'rxjs';
import { CustomerService } from '../../core/generated/services/customer.service';
import { LoadStatus } from './account-data';
import { OrderSummary } from './order-summary';

@Component({
  selector: 'app-invoice',
  imports: [MatButtonModule, RouterLink, OrderSummary, LoadStatus],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: 'account.scss',
  template: ` <div class="actions"><a routerLink="..">Back to order</a></div>
    <h1>Invoice</h1>
    <app-load-state [source]="invoice" />
    @if (invoice.hasValue()) {
      @let item = invoice.value().data;
      <p>Payment reference · {{ item.paymentReference }}</p>
      <app-order-summary [order]="item" />
      <div class="actions"><button matButton="filled" (click)="print()">Print invoice</button></div>
    }`,
})
export class Invoice {
  private readonly api = inject(CustomerService);
  private readonly params = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });
  protected readonly invoice = rxResource({
    params: () => this.params().get('id') ?? undefined,
    stream: ({ params: id }) => this.api.getInvoice({ id }).pipe(timeout(15000)),
  });
  protected print() {
    window.print();
  }
}
