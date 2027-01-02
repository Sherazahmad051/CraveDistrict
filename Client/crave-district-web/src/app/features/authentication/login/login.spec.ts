import { HttpErrorResponse } from '@angular/common/http';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Subject, of, throwError, type Observable } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../../core/auth/auth.service';
import { Login, loginErrorText } from './login';

type LoginFn = (email: string, password: string) => Observable<{ accessToken: string }>;

describe('Login', () => {
  const login = vi.fn<LoginFn>();
  let fixture: ComponentFixture<Login>;
  let navigate: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    login.mockReset();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [Login],
      providers: [provideRouter([]), { provide: AuthService, useValue: { login } }],
    });
    fixture = TestBed.createComponent(Login);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture.detectChanges();
  });

  function submit(email: string, password: string): void {
    (fixture.nativeElement.querySelector('#login-email') as HTMLInputElement).value = email;
    (fixture.nativeElement.querySelector('#login-password') as HTMLInputElement).value = password;
    (fixture.nativeElement.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  function button(): HTMLButtonElement {
    return fixture.nativeElement.querySelector('button[type="submit"]') as HTMLButtonElement;
  }

  function alertText(): string {
    return (fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement | null)?.textContent?.trim() ?? '';
  }

  it('labels both fields, disables the button while signing in and opens the POS by default', () => {
    const pending = new Subject<{ accessToken: string }>();
    login.mockReturnValue(pending);

    submit('cashier@cravdistrict.pk', 'StrongPass123');

    expect(login).toHaveBeenCalledWith('cashier@cravdistrict.pk', 'StrongPass123');
    expect(fixture.nativeElement.querySelector('label[for="login-email"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('label[for="login-password"]')).not.toBeNull();
    expect(button().disabled).toBe(true);
    expect(button().textContent?.trim()).toBe('Signing in...');
    expect(button().getAttribute('aria-busy')).toBe('true');
    expect(alertText()).toBe('');

    // A second submit while the first is in flight is ignored.
    (fixture.nativeElement.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    expect(login).toHaveBeenCalledTimes(1);

    pending.next({ accessToken: 'token' });
    pending.complete();
    fixture.detectChanges();

    expect(navigate).toHaveBeenCalledWith('/pos/billing');
    expect(button().disabled).toBe(false);
  });

  it('opens the screen given by next after signing in', () => {
    fixture.componentRef.setInput('next', '/kitchen/orders');
    login.mockReturnValue(of({ accessToken: 'token' }));

    submit('chef@cravdistrict.pk', 'StrongPass123');

    expect(navigate).toHaveBeenCalledWith('/kitchen/orders');
  });

  it('explains a wrong email or password, unlocks the button and marks the fields invalid', () => {
    login.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 401 })));

    submit('cashier@cravdistrict.pk', 'wrong-password');

    expect(alertText()).toBe('Email or password is incorrect.');
    expect(button().disabled).toBe(false);
    expect(button().textContent?.trim()).toBe('Sign in');
    const email = fixture.nativeElement.querySelector('#login-email') as HTMLInputElement;
    expect(email.getAttribute('aria-invalid')).toBe('true');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('maps unreachable server, rate limit and server detail errors to plain messages', () => {
    expect(loginErrorText(new HttpErrorResponse({ status: 0 })))
      .toBe('Cannot reach the server. Check your connection and try again.');
    expect(loginErrorText(new HttpErrorResponse({ status: 429 })))
      .toBe('Too many sign-in attempts. Wait a minute and try again.');
    expect(loginErrorText(new HttpErrorResponse({ status: 400, error: { detail: 'Email is required.' } })))
      .toBe('Email is required.');
    expect(loginErrorText(new HttpErrorResponse({ status: 500 })))
      .toBe('Sign in failed. Check your details and try again.');
  });
});
