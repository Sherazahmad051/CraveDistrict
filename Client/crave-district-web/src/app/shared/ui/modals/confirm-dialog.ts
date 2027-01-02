import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, viewChild } from '@angular/core';
import { ButtonDirective } from '../buttons/button.directive';
import { ConfirmService } from './confirm.service';

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * The single confirmation dialog of the app. Handles Escape, backdrop clicks, initial focus,
 * a simple focus trap and restoring focus to the trigger when closed.
 */
@Component({
  selector: 'app-confirm-dialog',
  imports: [ButtonDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'onEscape()',
  },
  template: `
    @if (confirm.request(); as req) {
      <div class="fixed inset-0 z-[80] grid place-items-center p-4">
        <div class="absolute inset-0" style="background: var(--cd-overlay)" (click)="cancel()" aria-hidden="true"></div>
        <div #panel role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-message"
             tabindex="-1" class="cd-card relative w-full max-w-md p-6"
             style="box-shadow: var(--cd-shadow-2)" (keydown)="onPanelKeydown($event)">
          <h2 id="confirm-title" class="text-2xl font-bold">{{ req.title }}</h2>
          <p id="confirm-message" class="mt-2 text-sm cd-muted">{{ req.message }}</p>
          <div class="mt-6 flex flex-wrap justify-end gap-2">
            <button #cancelButton type="button" appButton variant="secondary" (click)="cancel()">{{ req.cancelLabel }}</button>
            <button #confirmButton type="button" appButton [variant]="req.tone === 'danger' ? 'danger' : 'primary'" (click)="accept()">{{ req.confirmLabel }}</button>
          </div>
        </div>
      </div>
    }
  `,
})
export class ConfirmDialog {
  protected readonly confirm = inject(ConfirmService);
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');
  private readonly cancelButton = viewChild<ElementRef<HTMLButtonElement>>('cancelButton');
  private previouslyFocused: HTMLElement | null = null;

  constructor() {
    effect(() => {
      const request = this.confirm.request();
      if (request) {
        if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
          this.previouslyFocused = document.activeElement;
        }
        setTimeout(() => this.cancelButton()?.nativeElement.focus());
      } else if (this.previouslyFocused) {
        const target = this.previouslyFocused;
        this.previouslyFocused = null;
        target.focus?.();
      }
    });
  }

  protected cancel(): void {
    this.confirm.respond(false);
  }

  protected accept(): void {
    this.confirm.respond(true);
  }

  protected onEscape(): void {
    if (this.confirm.request()) this.cancel();
  }

  /** Keeps Tab / Shift+Tab inside the dialog while it is open. */
  protected onPanelKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Tab') return;
    const panel = this.panel()?.nativeElement;
    if (!panel) return;
    const focusable = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE));
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === panel)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }
}
