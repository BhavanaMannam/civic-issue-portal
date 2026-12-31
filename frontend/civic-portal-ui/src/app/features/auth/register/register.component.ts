import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { MasterDataService } from '../../../core/services/master-data.service';
import { Ward } from '../../../core/models/master-data.model';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="container py-5">
      <div class="row justify-content-center">
        <div class="col-md-8 col-lg-6">
          <div class="civic-card p-4 p-md-5">
            <div class="text-center mb-4">
              <div class="d-inline-flex align-items-center justify-content-center rounded-3 bg-success-subtle text-success mb-3" style="width:52px;height:52px;">
                <i class="bi bi-person-plus fs-3"></i>
              </div>
              <h3 class="fw-bold text-dark mb-1">Citizen Registration</h3>
              <p class="text-muted small mb-0">Join your local civic portal to report issues and track resolutions</p>
            </div>

            @if (error) {
              <div class="alert alert-danger py-2 small d-flex align-items-center gap-2">
                <i class="bi bi-exclamation-circle-fill"></i>
                <span>{{ error }}</span>
              </div>
            }

            <form (ngSubmit)="submit()" #regForm="ngForm">
              <div class="row g-3">
                <div class="col-12">
                  <label class="form-label small fw-semibold" for="fullName">Full Name</label>
                  <input
                    id="fullName"
                    name="fullName"
                    type="text"
                    class="form-control"
                    [(ngModel)]="fullName"
                    required
                    minlength="2"
                    placeholder="e.g. Ananya Sharma" />
                </div>

                <div class="col-md-6">
                  <label class="form-label small fw-semibold" for="email">Email Address</label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    class="form-control"
                    [(ngModel)]="email"
                    required
                    email
                    placeholder="you@example.com" />
                </div>

                <div class="col-md-6">
                  <label class="form-label small fw-semibold" for="phone">Phone (Optional)</label>
                  <input
                    id="phone"
                    name="phone"
                    type="tel"
                    class="form-control"
                    [(ngModel)]="phone"
                    placeholder="e.g. 9876543210" />
                </div>

                <div class="col-md-6">
                  <label class="form-label small fw-semibold" for="wardId">Home Ward (Optional)</label>
                  <select id="wardId" name="wardId" class="form-select" [(ngModel)]="wardId">
                    <option [ngValue]="null">Select your ward...</option>
                    @for (w of wards; track w.id) {
                      <option [ngValue]="w.id">{{ w.wardNumber }} &mdash; {{ w.name }}</option>
                    }
                  </select>
                </div>

                <div class="col-md-6">
                  <label class="form-label small fw-semibold" for="password">Password</label>
                  <input
                    id="password"
                    name="password"
                    type="password"
                    class="form-control"
                    [(ngModel)]="password"
                    required
                    minlength="6"
                    placeholder="Minimum 6 characters" />
                </div>
              </div>

              <button
                type="submit"
                class="btn btn-civic-primary w-100 py-2 mt-4 mb-3"
                [disabled]="loading || regForm.invalid">
                @if (loading) {
                  <span class="spinner-border spinner-border-sm me-2"></span>Creating account...
                } @else {
                  <i class="bi bi-check2-circle me-2"></i>Create Citizen Account
                }
              </button>
            </form>

            <p class="text-center small text-muted mb-0">
              Already registered? <a routerLink="/auth/login" class="fw-semibold text-decoration-none">Sign in here</a>
            </p>
          </div>
        </div>
      </div>
    </div>
  `
})
export class RegisterComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly masterData = inject(MasterDataService);
  private readonly router = inject(Router);

  wards: Ward[] = [];
  fullName = '';
  email = '';
  phone = '';
  wardId: number | null = null;
  password = '';
  loading = false;
  error = '';

  ngOnInit(): void {
    this.masterData.getWards().subscribe({
      next: (list) => (this.wards = list),
      error: () => {}
    });
  }

  submit(): void {
    this.error = '';
    this.loading = true;
    this.auth.register({
      fullName: this.fullName,
      email: this.email,
      phone: this.phone || null,
      password: this.password,
      wardId: this.wardId
    }).subscribe({
      next: () => this.router.navigate(['/']),
      error: (err) => {
        this.error = err.error?.error ?? 'Registration failed. Please check your details.';
        this.loading = false;
      }
    });
  }
}
