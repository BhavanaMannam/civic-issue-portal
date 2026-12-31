import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { API_BASE_URL } from '../models/issue.model';
import { AuthResponse, LoginRequest, OfficerSummary, RegisterRequest, UserProfile } from '../models/auth.model';

const TOKEN_KEY = 'civic_portal_token';
const USER_KEY = 'civic_portal_user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly baseUrl = `${API_BASE_URL}/api/auth`;

  readonly currentUser = signal<UserProfile | null>(this.readStoredUser());
  readonly isAuthenticated = computed(() => this.currentUser() !== null && this.getToken() !== null);
  readonly isAdmin = computed(() => this.currentUser()?.role === 'Admin');
  readonly isOfficer = computed(() => this.currentUser()?.role === 'FieldOfficer');
  readonly isStaff = computed(() => {
    const r = this.currentUser()?.role;
    return r === 'Admin' || r === 'FieldOfficer';
  });

  login(payload: LoginRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.baseUrl}/login`, payload).pipe(
      tap((res) => this.persistSession(res))
    );
  }

  register(payload: RegisterRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.baseUrl}/register`, payload).pipe(
      tap((res) => this.persistSession(res))
    );
  }

  refreshProfile(): Observable<UserProfile> {
    return this.http.get<UserProfile>(`${this.baseUrl}/me`).pipe(
      tap((user) => {
        localStorage.setItem(USER_KEY, JSON.stringify(user));
        this.currentUser.set(user);
      })
    );
  }

  getOfficers(): Observable<OfficerSummary[]> {
    return this.http.get<OfficerSummary[]>(`${this.baseUrl}/officers`);
  }

  getToken(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  }

  logout(redirect = true): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    this.currentUser.set(null);
    if (redirect) {
      this.router.navigate(['/']);
    }
  }

  private persistSession(res: AuthResponse): void {
    localStorage.setItem(TOKEN_KEY, res.token);
    localStorage.setItem(USER_KEY, JSON.stringify(res.user));
    this.currentUser.set(res.user);
  }

  private readStoredUser(): UserProfile | null {
    try {
      const raw = localStorage.getItem(USER_KEY);
      if (!raw || !localStorage.getItem(TOKEN_KEY)) return null;
      return JSON.parse(raw) as UserProfile;
    } catch {
      return null;
    }
  }
}
