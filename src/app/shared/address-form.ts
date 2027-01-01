import { ChangeDetectionStrategy, Component, input, output, linkedSignal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { FormField, form, maxLength, pattern, required } from '@angular/forms/signals';
import type { SaveAddress$Params } from '../core/generated/fn/checkout/save-address';

export type AddressInput = SaveAddress$Params['body'];
@Component({
  selector: 'app-address-form',
  imports: [FormField, MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    form,
    .form-grid {
      display: grid;
      gap: 1rem;
    }
    .form-grid {
      grid-template-columns: repeat(auto-fit, minmax(min(15rem, 100%), 1fr));
    }
    label {
      font-weight: 650;
      font-size: 0.9rem;
    }
    input {
      font: inherit;
      color: var(--ink);
      background: var(--surface);
      width: 100%;
      min-height: 2.7rem;
      padding: 0.55rem 0.75rem;
      margin-top: 0.25rem;
      border-radius: 0.65rem;
      border: 1px solid var(--muted);
    }
    small {
      color: var(--danger);
    }
  `,
  template: ` <form novalidate (submit)="$event.preventDefault(); save()">
    <div class="form-grid">
      @for (field of fields; track field.key) {
        <label [for]="field.key"
          >{{ field.label }}
          <input
            [id]="field.key"
            [autocomplete]="field.autocomplete"
            [formField]="addressForm[field.key]"
            [attr.aria-invalid]="
              addressForm[field.key]().touched() && addressForm[field.key]().invalid()
            "
            [attr.aria-describedby]="field.key + '-error'"
          />
          <small data-field-error [id]="field.key + '-error'">
            @if (addressForm[field.key]().touched()) {
              {{ addressForm[field.key]().errors()[0]?.message }}
            }
          </small>
        </label>
      }
    </div>
    <div>
      <button matButton="outlined" [disabled]="busy()" type="submit">Save address</button>
    </div>
  </form>`,
})
export class AddressForm {
  readonly busy = input.required<boolean>();
  readonly initial = input<AddressInput>();
  readonly saved = output<AddressInput>();
  private readonly address = linkedSignal(() => {
    const value = this.initial();
    return {
      recipient: value?.recipient ?? '',
      phone: value?.phone ?? '',
      line1: value?.line1 ?? '',
      line2: value?.line2 ?? '',
      city: value?.city ?? '',
      region: value?.region ?? '',
      postalCode: value?.postalCode ?? '',
      country: value?.country ?? 'IN',
    };
  });
  protected readonly fields = [
    { key: 'recipient', label: 'Full name', autocomplete: 'name', max: 120 },
    { key: 'phone', label: 'Phone', autocomplete: 'tel', max: 24 },
    { key: 'line1', label: 'Address line 1', autocomplete: 'address-line1', max: 200 },
    { key: 'line2', label: 'Address line 2 (optional)', autocomplete: 'address-line2', max: 200 },
    { key: 'city', label: 'City', autocomplete: 'address-level2', max: 120 },
    { key: 'region', label: 'State or region', autocomplete: 'address-level1', max: 120 },
    { key: 'postalCode', label: 'Postal code', autocomplete: 'postal-code', max: 16 },
    { key: 'country', label: 'Country code', autocomplete: 'country', max: 2 },
  ] as const;
  protected readonly addressForm = form(this.address, (path) => {
    for (const { key, max, label } of this.fields) {
      maxLength(path[key], max, { message: 'Use ' + max + ' characters or fewer.' });
      if (key !== 'line2') {
        required(path[key], { message: 'Enter ' + label.toLowerCase() + '.' });
        pattern(path[key], /\S/, { message: 'Enter ' + label.toLowerCase() + '.' });
      }
    }
    pattern(path.country, /^[A-Za-z]{2}$/, { message: 'Use a two-letter country code.' });
  });
  protected save() {
    if (this.addressForm().invalid()) {
      for (const { key } of this.fields) this.addressForm[key]().markAsTouched();
      this.fields
        .map(({ key }) => this.addressForm[key]())
        .find((field) => field.invalid())
        ?.focusBoundControl();
      return;
    }
    const body = this.address();
    this.saved.emit({ ...body, country: body.country.toUpperCase() });
  }
}
