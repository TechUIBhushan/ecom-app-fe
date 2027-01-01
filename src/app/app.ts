import { Component, ChangeDetectionStrategy } from '@angular/core';
import { Shell } from './layouts/shell';
@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Shell],
  template: '<app-shell />',
})
export class App {}
