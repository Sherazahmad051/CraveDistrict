import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Reports } from '../../reports/reports';

@Component({
  selector: 'app-admin-reports',
  imports: [Reports],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-reports heading="Reports"
                 subtitle="Sales, best sellers, categories and payment methods for the dates you choose." />
  `,
})
export class AdminReports {}
