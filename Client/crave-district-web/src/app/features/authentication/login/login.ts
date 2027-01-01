import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';

@Component({
  selector: 'app-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="mx-auto max-w-sm space-y-3 p-8" (submit)="$event.preventDefault(); login(email.value, password.value)">
      <h1 class="text-4xl font-bold">Staff Login</h1>
      <label class="block">Email <input #email type="email" required class="w-full rounded border bg-white p-3"></label>
      <label class="block">Password <input #password type="password" required class="w-full rounded border bg-white p-3"></label>
      <button class="w-full rounded-full bg-ember p-4 text-white">Sign in</button>
      <p role="alert">{{ error() }}</p>
    </form>
  `,
})
export class Login {
  readonly next = input<string | undefined>();
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly error = signal('');

  protected login(email: string, password: string): void {
    this.error.set('');
    this.auth.login(email, password).subscribe({
      next: () => void this.router.navigateByUrl(this.next() ?? '/pos/billing'),
      error: () => this.error.set('Sign in failed. Check your details and that the API is running.'),
    });
  }
}
