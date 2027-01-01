import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { LoadingService } from './core/interceptors/loading.interceptor';
import { NotificationService, type NotificationKind } from './core/services/notification.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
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
      case 'success': return 'bg-charcoal text-cream';
      case 'warning': return 'bg-mustard text-charcoal';
      default: return 'border border-charcoal bg-white text-charcoal';
    }
  }
}
