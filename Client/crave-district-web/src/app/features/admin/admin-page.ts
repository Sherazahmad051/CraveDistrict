import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, signal } from '@angular/core';
import type { Observable } from 'rxjs';

/** Readable failure text for an admin save: the API's own detail when there is one. */
export function adminErrorText(error: HttpErrorResponse): string {
  if (error.status === 401) return 'Session expired. Sign in again.';
  return error.error?.detail ?? error.error?.title ?? 'Not saved. Check the fields and your permission.';
}

/**
 * Shared save/error plumbing for the admin screens: one request at a time, a single message line
 * ("Saved." or the failure reason) and a form-version counter. Templates wrap their fields in
 * `@for (v of [formVersion()]; track v)` so a successful save re-renders them as a clean,
 * freshly bound form instead of leaving the previous text in place.
 */
export abstract class AdminPage {
  protected readonly http = inject(HttpClient);
  protected readonly message = signal('');
  protected readonly failed = signal(false);
  protected readonly busy = signal(false);
  protected readonly formVersion = signal(0);

  protected send(request: Observable<unknown>, done: () => void, success = 'Saved.'): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.message.set('');
    this.failed.set(false);
    request.subscribe({
      next: () => {
        this.busy.set(false);
        this.failed.set(false);
        this.message.set(success);
        this.formVersion.update(version => version + 1);
        done();
      },
      error: (error: HttpErrorResponse) => {
        this.busy.set(false);
        this.failed.set(true);
        this.message.set(adminErrorText(error));
      },
    });
  }

  /** Shows a local validation message in the status line without calling the API. */
  protected warn(text: string): void {
    this.failed.set(true);
    this.message.set(text);
  }

  /** Re-renders forms from their current bindings (used when cancelling or switching an edit). */
  protected resetForms(): void {
    this.formVersion.update(version => version + 1);
  }
}
