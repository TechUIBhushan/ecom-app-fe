import { afterNextRender, ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NgOptimizedImage, DatePipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { ServiceState } from '../../shared/service-state';
import { StatusFacade } from './status-facade';

@Component({
  selector: 'app-status-page',
  imports: [NgOptimizedImage, MatButtonModule, DatePipe, ServiceState],
  providers: [StatusFacade],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './status-page.html',
  styleUrl: './status-page.scss',
})
export class StatusPage {
  protected readonly status = inject(StatusFacade);
  constructor() {
    afterNextRender(() => this.status.refresh());
  }
}
