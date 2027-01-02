import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Subject, throwError, type Observable } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../../core/auth/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { ChangePassword } from './change-password';

type ChangeFn = (currentPassword: string, newPassword: string) => Observable<void>;

describe('ChangePassword', () => {
  const roles = signal<string[]>(['Cashier']);
  const changePassword = vi.fn<ChangeFn>();
  let fixture: ComponentFixture<ChangePassword>;
  let navigate: ReturnType<typeof vi.spyOn>;
  let notifications: NotificationService;

  beforeEach(() => {
    changePassword.mockReset();
    roles.set(['Cashier']);
    TestBed.configureTestingModule({
      imports: [ChangePassword],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { roles, changePassword } },
      ],
    });
    fixture = TestBed.createComponent(ChangePassword);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    notifications = TestBed.inject(NotificationService);
    fixture.detectChanges();
  });

  function fill(current: string, next: string, confirm: string): void {
    const inputs = Array.from(fixture.nativeElement.querySelectorAll('input')) as HTMLInputElement[];
    inputs[0].value = current;
    inputs[1].value = next;
    inputs[2].value = confirm;
    (fixture.nativeElement.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  function alertText(): string {
    return (fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement).textContent?.trim() ?? '';
  }

  function submitButton(): HTMLButtonElement {
    return fixture.nativeElement.querySelector('button') as HTMLButtonElement;
  }

  it('rejects a mismatched confirmation before calling the API', () => {
    fill('Old-Pass-2027!', 'New-Pass-2027!', 'Different-Pass-2027!');

    expect(alertText()).toBe('New password and confirmation do not match.');
    expect(changePassword).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('requires the current and new password', () => {
    fill('', 'New-Pass-2027!', 'New-Pass-2027!');
    expect(alertText()).toBe('Enter your current password and a new password.');

    fill('Old-Pass-2027!', '', '');
    expect(alertText()).toBe('Enter your current password and a new password.');

    expect(changePassword).not.toHaveBeenCalled();
  });

  it('shows the server detail inline and stays on the page when the change fails', () => {
    changePassword.mockReturnValue(throwError(() => new HttpErrorResponse({
      status: 400, error: { detail: 'Current password is incorrect.' },
    })));

    fill('Wrong-Pass-2027!', 'New-Pass-2027!', 'New-Pass-2027!');

    expect(changePassword).toHaveBeenCalledWith('Wrong-Pass-2027!', 'New-Pass-2027!');
    expect(alertText()).toBe('Current password is incorrect.');
    expect(navigate).not.toHaveBeenCalled();
    expect(notifications.items()).toEqual([]);
    expect(submitButton().disabled).toBe(false);
  });

  it('falls back to a generic message when the server sends no detail', () => {
    changePassword.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));

    fill('Old-Pass-2027!', 'New-Pass-2027!', 'New-Pass-2027!');

    expect(alertText()).toBe('Password could not be changed. Check your details and try again.');
  });

  it('disables the button while saving, then notifies and sends POS staff to the POS login', () => {
    const pending = new Subject<void>();
    changePassword.mockReturnValue(pending);

    fill('Old-Pass-2027!', 'New-Pass-2027!', 'New-Pass-2027!');

    expect(submitButton().disabled).toBe(true);
    expect(submitButton().textContent?.trim()).toBe('Saving...');

    pending.next();
    pending.complete();
    fixture.detectChanges();

    expect(notifications.items().map(item => item.message))
      .toEqual(['Password changed. Sign in again with your new password.']);
    expect(navigate).toHaveBeenCalledWith('/pos/login');
  });

  it('sends kitchen-only staff to the kitchen login', () => {
    roles.set(['Kitchen']);
    const pending = new Subject<void>();
    changePassword.mockReturnValue(pending);

    fill('Old-Pass-2027!', 'New-Pass-2027!', 'New-Pass-2027!');
    pending.next();
    pending.complete();
    fixture.detectChanges();

    expect(navigate).toHaveBeenCalledWith('/kitchen/login');
  });
});
