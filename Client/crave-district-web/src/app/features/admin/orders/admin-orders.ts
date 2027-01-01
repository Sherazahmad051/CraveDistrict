import { ChangeDetectionStrategy, Component } from '@angular/core';
import { PlaceholderPage } from '../../../shared/utilities/placeholder-page';

@Component({
  selector: 'app-admin-orders',
  imports: [PlaceholderPage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-placeholder-page title="Orders" />`,
})
export class AdminOrders {}
