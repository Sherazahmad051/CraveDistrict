import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Reports } from '../../reports/reports';

@Component({
  selector: 'app-admin-dashboard',
  imports: [Reports],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-reports />`,
})
export class AdminDashboard {}
