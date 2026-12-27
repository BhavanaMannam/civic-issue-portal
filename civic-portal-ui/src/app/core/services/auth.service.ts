import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { AuthResponse } from '../models/portal.models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  readonly apiBase = 'http://localhost:5000';
  currentUser = signal<AuthResponse | null>(this.loadUser());

  login(email: string, password: string) {
    return this.http.post<AuthResponse>(`${this.apiBase}/api/auth/login`, { email, password }).pipe(
      tap(res => this.setSession(res))
    );
  }

  register(payload: { fullName: string; email: string; phone: string; password: string; wardId?: number | null }) {
    return this.http.post<AuthResponse>(`${this.apiBase}/api/auth/register`, payload).pipe(
      tap(res => this.setSession(res))
    );
  }

  logout() {
    localStorage.removeItem('civic_user');
    this.currentUser.set(null);
    this.router.navigate(['/']);
  }

  private setSession(res: AuthResponse) {
    localStorage.setItem('civic_user', JSON.stringify(res));
    this.currentUser.set(res);
  }

  private loadUser(): AuthResponse | null {
    const raw = localStorage.getItem('civic_user');
    return raw ? JSON.parse(raw) : null;
  }
}
