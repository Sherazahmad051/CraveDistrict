import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-loading-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<p role="status" class="opacity-70">Loading...</p>',
})
export class LoadingState {}
