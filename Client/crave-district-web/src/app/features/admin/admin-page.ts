import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, signal } from '@angular/core';
import { Observable } from 'rxjs';

export const ADMIN_FORM_STYLES = `
  input, select { border: 1px solid #999; border-radius: 6px; padding: 8px; background: white; }
  button { border: 1px solid #16110F; border-radius: 6px; padding: 8px 12px; }
`;

/** Shared save/error plumbing for the small admin forms. */
export abstract class AdminPage {
  protected readonly http = inject(HttpClient);
  protected readonly message = signal('');

  protected send(request: Observable<unknown>, done: () => void): void {
    request.subscribe({
      next: () => {
        this.message.set('Saved.');
        done();
      },
      error: (error: HttpErrorResponse) =>
        this.message.set(error.error?.detail ?? 'Not saved. Check the fields and your permission.'),
    });
  }
}
