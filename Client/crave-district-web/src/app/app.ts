import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { LoadingService } from './core/interceptors/loading.interceptor';
import { NotificationService, type NotificationKind } from './core/services/notification.service';
import { ConfirmDialog } from './shared/ui/modals/confirm-dialog';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, ConfirmDialog],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly loading = inject(LoadingService);
  protected readonly notifications = inject(NotificationService);

  protected tone(kind: NotificationKind): string {
    switch (kind) {
      case 'error': return 'bg-ember text-white';
      case 'success': return 'bg-panel text-on-panel';
      case 'warning': return 'bg-mustard text-charcoal';
      default: return 'border border-line-strong bg-surface text-ink';
    }
  }
}
