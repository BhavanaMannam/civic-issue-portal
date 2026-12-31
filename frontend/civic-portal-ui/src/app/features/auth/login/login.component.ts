import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="container py-5">
      <div class="row justify-content-center">
        <div class="col-md-7 col-lg-5">
          <div class="civic-card p-4 p-md-5">
            <div class="text-center mb-4">
              <div class="d-inline-flex align-items-center justify-content-center rounded-3 bg-primary-subtle text-primary mb-3" style="width:52px;height:52px;">
                <i class="bi bi-shield-lock fs-3"></i>
              </div>
              <h3 class="fw-bold text-dark mb-1">Welcome Back</h3>
              <p class="text-muted small mb-0">Sign in to report issues, track SLA status, or manage queues</p>
            </div>

            @if (error) {
              <div class="alert alert-danger py-2 small d-flex align-items-center gap-2">
                <i class="bi bi-exclamation-circle-fill"></i>
                <span>{{ error }}</span>
              </div>
            }

            <form (ngSubmit)="submit()" #loginForm="ngForm">
              <div class="mb-3">
                <label class="form-label small fw-semibold" for="email">Email Address</label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  class="form-control"
                  [(ngModel)]="email"
                  required
                  email
                  placeholder="name@example.com" />
              </div>

              <div class="mb-3">
                <label class="form-label small fw-semibold" for="password">Password</label>
                <div class="input-group">
                  <input
                    id="password"
                    name="password"
                    [type]="showPassword ? 'text' : 'password'"
                    class="form-control"
                    [(ngModel)]="password"
                    required
                    placeholder="Enter your password" />
                  <button
                    type="button"
                    class="btn btn-outline-secondary"
                    (click)="showPassword = !showPassword"
                    aria-label="Toggle password visibility">
                    <i class="bi" [ngClass]="showPassword ? 'bi-eye-slash' : 'bi-eye'"></i>
                  </button>
                </div>
              </div>

              <button
                type="submit"
                class="btn btn-civic-primary w-100 py-2 mb-3"
                [disabled]="loading || loginForm.invalid">
                @if (loading) {
                  <span class="spinner-border spinner-border-sm me-2"></span>Signing in...
                } @else {
                  <i class="bi bi-box-arrow-in-right me-2"></i>Sign In
                }
              </button>
            </form>

            <p class="text-center small text-muted mb-4">
              New citizen? <a routerLink="/auth/register" class="fw-semibold text-decoration-none">Create an account</a>
            </p>

            <div class="border-top pt-3">
              <div class="small fw-semibold text-muted mb-2 text-center">Demo Quick-Fill Accounts</div>
              <div class="d-grid gap-2">
                <button type="button" class="btn btn-sm btn-outline-secondary text-start d-flex justify-content-between" (click)="fill('admin@civic.gov', 'Admin@123')">
                  <span><i class="bi bi-person-badge me-2 text-danger"></i>Admin</span>
                  <span class="text-muted small">admin&#64;civic.gov</span>
                </button>
                <button type="button" class="btn btn-sm btn-outline-secondary text-start d-flex justify-content-between" (click)="fill('officer1@civic.gov', 'Officer@123')">
                  <span><i class="bi bi-tools me-2 text-primary"></i>Field Officer</span>
                  <span class="text-muted small">officer1&#64;civic.gov</span>
                </button>
                <button type="button" class="btn btn-sm btn-outline-secondary text-start d-flex justify-content-between" (click)="fill('citizen1@civic.com', 'Citizen@123')">
                  <span><i class="bi bi-person me-2 text-success"></i>Citizen</span>
                  <span class="text-muted small">citizen1&#64;civic.com</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  email = '';
  password = '';
  showPassword = false;
  loading = false;
  error = '';

  fill(email: string, password: string): void {
    this.email = email;
    this.password = password;
    this.error = '';
  }

  submit(): void {
    this.error = '';
    this.loading = true;
    this.auth.login({ email: this.email, password: this.password }).subscribe({
      next: (res) => {
        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
        if (returnUrl) {
          this.router.navigateByUrl(returnUrl);
        } else if (res.user.role === 'Admin') {
          this.router.navigate(['/admin/dashboard']);
        } else if (res.user.role === 'FieldOfficer') {
          this.router.navigate(['/officer/queue']);
        } else {
          this.router.navigate(['/']);
        }
      },
      error: (err) => {
        this.error = err.error?.error ?? 'Unable to sign in. Please verify your credentials.';
        this.loading = false;
      }
    });
  }
}
