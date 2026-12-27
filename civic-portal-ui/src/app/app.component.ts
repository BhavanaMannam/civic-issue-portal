import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './core/services/auth.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <nav class="navbar navbar-expand-lg navbar-dark bg-primary shadow-sm">
      <div class="container">
        <a class="navbar-brand fw-bold" routerLink="/"><i class="bi bi-building-check"></i> CivicPortal</a>
        <div class="navbar-nav me-auto">
          <a class="nav-link" routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{exact: true}">Public Feed & Map</a>
          <a class="nav-link" *ngIf="auth.currentUser()?.role === 'Citizen'" routerLink="/report" routerLinkActive="active">Report Issue</a>
          <a class="nav-link" *ngIf="auth.currentUser()?.role === 'FieldOfficer'" routerLink="/officer" routerLinkActive="active">My Assigned Queue</a>
          <a class="nav-link" *ngIf="auth.currentUser()?.role === 'Admin'" routerLink="/admin" routerLinkActive="active">Admin Dashboard</a>
        </div>
        <div class="d-flex align-items-center gap-2">
          <ng-container *ngIf="auth.currentUser() as u; else guest">
            <span class="text-white small">{{ u.fullName }} <span class="badge bg-light text-primary">{{ u.role }}</span></span>
            <button class="btn btn-sm btn-outline-light" (click)="auth.logout()">Logout</button>
          </ng-container>
          <ng-template #guest>
            <a routerLink="/login" class="btn btn-sm btn-light text-primary fw-semibold">Sign In / Register</a>
          </ng-template>
        </div>
      </div>
    </nav>
    <router-outlet />
  `
})
export class AppComponent {
  auth = inject(AuthService);
}
