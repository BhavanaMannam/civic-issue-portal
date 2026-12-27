import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { PortalService } from '../../core/services/portal.service';
import { Ward } from '../../core/models/portal.models';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="container py-5">
      <div class="row justify-content-center">
        <div class="col-md-5">
          <div class="card shadow-sm">
            <div class="card-header bg-white">
              <ul class="nav nav-tabs card-header-tabs">
                <li class="nav-item">
                  <button class="nav-link" [class.active]="mode() === 'login'" (click)="mode.set('login')">Sign In</button>
                </li>
                <li class="nav-item">
                  <button class="nav-link" [class.active]="mode() === 'register'" (click)="mode.set('register')">Citizen Register</button>
                </li>
              </ul>
            </div>

            <div class="card-body p-4">
              <div class="alert alert-danger py-2" *ngIf="error()">{{ error() }}</div>

              <form *ngIf="mode() === 'login'" (ngSubmit)="submitLogin()">
                <div class="mb-3">
                  <label class="form-label">Email</label>
                  <input [(ngModel)]="email" name="email" type="email" class="form-control" required />
                </div>
                <div class="mb-3">
                  <label class="form-label">Password</label>
                  <input [(ngModel)]="password" name="password" type="password" class="form-control" required />
                </div>
                <button class="btn btn-primary w-100 mb-3" type="submit">Sign In</button>

                <div class="border-top pt-3">
                  <small class="text-muted d-block mb-2">Quick Demo Login:</small>
                  <div class="d-flex gap-2 flex-wrap">
                    <button type="button" class="btn btn-sm btn-outline-primary" (click)="quick('citizen1@civic.com','Citizen@123')">Citizen</button>
                    <button type="button" class="btn btn-sm btn-outline-warning text-dark" (click)="quick('officer1@civic.gov','Officer@123')">Officer (Roads)</button>
                    <button type="button" class="btn btn-sm btn-outline-info text-dark" (click)="quick('officer2@civic.gov','Officer@123')">Officer (Water)</button>
                    <button type="button" class="btn btn-sm btn-outline-dark" (click)="quick('admin@civic.gov','Admin@123')">Admin</button>
                  </div>
                </div>
              </form>

              <form *ngIf="mode() === 'register'" (ngSubmit)="submitRegister()">
                <div class="mb-2">
                  <label class="form-label">Full Name</label>
                  <input [(ngModel)]="reg.fullName" name="fullName" class="form-control" required />
                </div>
                <div class="mb-2">
                  <label class="form-label">Email</label>
                  <input [(ngModel)]="reg.email" name="regEmail" type="email" class="form-control" required />
                </div>
                <div class="mb-2">
                  <label class="form-label">Phone</label>
                  <input [(ngModel)]="reg.phone" name="phone" class="form-control" required />
                </div>
                <div class="mb-2">
                  <label class="form-label">Home Ward</label>
                  <select [(ngModel)]="reg.wardId" name="wardId" class="form-select">
                    <option [ngValue]="null">-- Select Ward (Optional) --</option>
                    <option *ngFor="let w of wards()" [ngValue]="w.id">{{ w.wardNumber }} - {{ w.name }}</option>
                  </select>
                </div>
                <div class="mb-3">
                  <label class="form-label">Password (min 6 chars)</label>
                  <input [(ngModel)]="reg.password" name="regPass" type="password" class="form-control" required />
                </div>
                <button class="btn btn-success w-100" type="submit">Create Citizen Account</button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  `
})
export class LoginComponent implements OnInit {
  private auth = inject(AuthService);
  private portal = inject(PortalService);
  private router = inject(Router);

  mode = signal<'login' | 'register'>('login');
  wards = signal<Ward[]>([]);
  error = signal('');
  email = 'citizen1@civic.com';
  password = 'Citizen@123';
  reg = { fullName: '', email: '', phone: '', password: '', wardId: null as number | null };

  ngOnInit() {
    this.portal.getWards().subscribe(res => this.wards.set(res));
  }

  quick(e: string, p: string) {
    this.email = e;
    this.password = p;
    this.submitLogin();
  }

  submitLogin() {
    this.error.set('');
    this.auth.login(this.email, this.password).subscribe({
      next: user => {
        if (user.role === 'Admin') this.router.navigate(['/admin']);
        else if (user.role === 'FieldOfficer') this.router.navigate(['/officer']);
        else this.router.navigate(['/']);
      },
      error: err => this.error.set(err.error?.message || 'Login failed.')
    });
  }

  submitRegister() {
    this.error.set('');
    this.auth.register(this.reg).subscribe({
      next: () => this.router.navigate(['/']),
      error: err => this.error.set(err.error?.message || 'Registration failed.')
    });
  }
}
