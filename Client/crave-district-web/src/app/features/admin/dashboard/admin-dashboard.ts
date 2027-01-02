import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Reports } from '../../reports/reports';

@Component({
  selector: 'app-admin-dashboard',
  imports: [Reports],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-reports heading="Dashboard"
                 subtitle="Sales at a glance for the dates you choose. Head to Reports for the same breakdown under its own link." />
  `,
})
export class AdminDashboard {}
