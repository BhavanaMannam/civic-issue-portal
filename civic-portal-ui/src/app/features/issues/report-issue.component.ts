import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { PortalService } from '../../core/services/portal.service';
import { IssueCategory, Ward } from '../../core/models/portal.models';

@Component({
  selector: 'app-report-issue',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="container py-4">
      <div class="row justify-content-center">
        <div class="col-lg-8">
          <div class="card shadow-sm">
            <div class="card-header bg-primary text-white fw-bold">
              <i class="bi bi-megaphone-fill"></i> Report a Civic Infrastructure Issue
            </div>
            <div class="card-body p-4">
              <div class="alert alert-danger" *ngIf="error()">{{ error() }}</div>

              <div class="row g-3 mb-3">
                <div class="col-md-6">
                  <label class="form-label fw-semibold">Ward *</label>
                  <select [(ngModel)]="wardId" (ngModelChange)="checkDuplicates()" class="form-select" required>
                    <option [ngValue]="null">-- Select Municipal Ward --</option>
                    <option *ngFor="let w of wards()" [ngValue]="w.id">{{ w.wardNumber }} - {{ w.name }}</option>
                  </select>
                </div>
                <div class="col-md-6">
                  <label class="form-label fw-semibold">Issue Category *</label>
                  <select [(ngModel)]="categoryId" (ngModelChange)="checkDuplicates()" class="form-select" required>
                    <option [ngValue]="null">-- Select Category --</option>
                    <option *ngFor="let c of categories()" [ngValue]="c.id">{{ c.name }} (SLA: {{ c.slaHours }}h)</option>
                  </select>
                </div>
              </div>

              <!-- Duplicate Warning Banner -->
              <div class="alert alert-warning" *ngIf="duplicates().length > 0">
                <h6 class="alert-heading fw-bold"><i class="bi bi-exclamation-triangle-fill"></i> Similar Open Issues Found in This Ward!</h6>
                <p class="small mb-2">To avoid duplicate tickets, check if your issue is already listed and upvote it instead:</p>
                <ul class="list-group list-group-flush mb-2">
                  <li class="list-group-item d-flex justify-content-between align-items-center bg-transparent px-0 py-1" *ngFor="let d of duplicates()">
                    <span><strong>{{ d.ticketCode }}</strong>: {{ d.title }} ({{ d.addressLandmark }})</span>
                    <a [routerLink]="['/issues', d.id]" class="btn btn-sm btn-outline-dark">View & Upvote ({{ d.upvoteCount }})</a>
                  </li>
                </ul>
              </div>

              <div class="mb-3">
                <label class="form-label fw-semibold">Issue Title *</label>
                <input [(ngModel)]="title" class="form-control" placeholder="e.g., Deep pothole near Main Bus Stop" required />
              </div>

              <div class="mb-3">
                <label class="form-label fw-semibold">Detailed Description *</label>
                <textarea [(ngModel)]="description" rows="3" class="form-control" placeholder="Describe severity, safety impact, and duration..." required></textarea>
              </div>

              <div class="mb-3">
                <label class="form-label fw-semibold">Street Address / Landmark *</label>
                <input [(ngModel)]="addressLandmark" class="form-control" placeholder="e.g., Opp. Central Market Gate 1" required />
              </div>

              <div class="row g-3 mb-3">
                <div class="col-md-5">
                  <label class="form-label">Latitude (Optional)</label>
                  <input [(ngModel)]="latitude" type="number" step="0.000001" class="form-control" />
                </div>
                <div class="col-md-5">
                  <label class="form-label">Longitude (Optional)</label>
                  <input [(ngModel)]="longitude" type="number" step="0.000001" class="form-control" />
                </div>
                <div class="col-md-2 d-flex align-items-end">
                  <button type="button" class="btn btn-outline-secondary w-100" (click)="useBrowserGps()">
                    <i class="bi bi-crosshair"></i> GPS
                  </button>
                </div>
              </div>

              <div class="mb-4">
                <label class="form-label fw-semibold">Photo Evidence (.jpg, .png, max 5MB)</label>
                <input type="file" accept=".jpg,.jpeg,.png" (change)="onFileSelected($event)" class="form-control" />
                <img *ngIf="previewUrl()" [src]="previewUrl()" class="img-thumbnail mt-2" style="max-height: 180px;" />
              </div>

              <div class="d-flex justify-content-end gap-2">
                <a routerLink="/" class="btn btn-outline-secondary">Cancel</a>
                <button class="btn btn-primary px-4" [disabled]="submitting()" (click)="submit()">
                  {{ submitting() ? 'Submitting...' : 'Submit Civic Report' }}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `
})
export class ReportIssueComponent implements OnInit {
  private portal = inject(PortalService);
  private router = inject(Router);

  wards = signal<Ward[]>([]);
  categories = signal<IssueCategory[]>([]);
  duplicates = signal<any[]>([]);
  previewUrl = signal<string | null>(null);
  error = signal('');
  submitting = signal(false);

  wardId: number | null = null;
  categoryId: number | null = null;
  title = '';
  description = '';
  addressLandmark = '';
  latitude: number | null = 16.2355;
  longitude: number | null = 80.0505;
  selectedFile?: File;

  ngOnInit() {
    this.portal.getWards().subscribe(res => this.wards.set(res));
    this.portal.getCategories().subscribe(res => this.categories.set(res));
  }

  checkDuplicates() {
    if (this.wardId && this.categoryId) {
      this.portal.checkDuplicates(this.wardId, this.categoryId).subscribe(res => this.duplicates.set(res));
    }
  }

  useBrowserGps() {
    navigator.geolocation?.getCurrentPosition(pos => {
      this.latitude = Number(pos.coords.latitude.toFixed(6));
      this.longitude = Number(pos.coords.longitude.toFixed(6));
    });
  }

  onFileSelected(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (file) {
      this.selectedFile = file;
      const reader = new FileReader();
      reader.onload = () => this.previewUrl.set(reader.result as string);
      reader.readAsDataURL(file);
    }
  }

  submit() {
    if (!this.wardId || !this.categoryId || !this.title || !this.description || !this.addressLandmark) {
      this.error.set('Please fill all required fields marked with *.');
      return;
    }

    const fd = new FormData();
    fd.append('wardId', String(this.wardId));
    fd.append('categoryId', String(this.categoryId));
    fd.append('title', this.title);
    fd.append('description', this.description);
    fd.append('addressLandmark', this.addressLandmark);
    if (this.latitude !== null) fd.append('latitude', String(this.latitude));
    if (this.longitude !== null) fd.append('longitude', String(this.longitude));
    if (this.selectedFile) fd.append('evidencePhoto', this.selectedFile);

    this.submitting.set(true);
    this.portal.createIssue(fd).subscribe({
      next: res => this.router.navigate(['/issues', res.id]),
      error: err => {
        this.submitting.set(false);
        this.error.set(err.error?.message || 'Submission failed.');
      }
    });
  }
}
