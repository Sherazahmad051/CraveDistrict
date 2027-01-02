import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../../core/auth/auth.service';
import { SessionMenu } from './session-menu';

describe('SessionMenu', () => {
  const isAuthenticated = signal(false);
  const logout = vi.fn();

  beforeEach(() => {
    isAuthenticated.set(false);
    logout.mockReset();
    TestBed.configureTestingModule({
      imports: [SessionMenu],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { isAuthenticated, logout } },
      ],
    });
  });

  it('renders nothing for guests', () => {
    const fixture = TestBed.createComponent(SessionMenu);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent.trim()).toBe('');
    expect(fixture.nativeElement.querySelector('button')).toBeNull();
  });

  it('shows change-password and sign-out controls for a signed-in session', () => {
    isAuthenticated.set(true);
    const fixture = TestBed.createComponent(SessionMenu);
    fixture.detectChanges();

    const link = fixture.nativeElement.querySelector('a') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('/account/password');
    expect(link.textContent?.trim()).toBe('Change password');

    const button = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    expect(button.textContent?.trim()).toBe('Sign out');
    button.click();
    expect(logout).toHaveBeenCalledTimes(1);
  });
});
