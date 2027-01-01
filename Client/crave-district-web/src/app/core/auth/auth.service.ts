import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { AuthStore } from './auth.store';
import { apiUrl } from '../configuration/app-config';

export interface LoginResponse {
  accessToken: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly store = inject(AuthStore);
  private readonly router = inject(Router);

  readonly token = this.store.token;
  readonly roles = this.store.roles;
  readonly isAuthenticated = this.store.isAuthenticated;

  login(email: string, password: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(apiUrl('/api/v1/auth/login'), { email, password }).pipe(
      tap(response => this.store.setToken(response.accessToken)),
    );
  }

  logout(redirect = true): void {
    this.store.clear();
    if (redirect) void this.router.navigateByUrl('/pos/login');
  }
}
