import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { IssueService } from '../../../core/services/issue.service';
import { MasterDataService } from '../../../core/services/master-data.service';
import { AuthService } from '../../../core/services/auth.service';
import { DuplicateCandidate } from '../../../core/models/issue.model';
import { IssueCategory, Ward } from '../../../core/models/master-data.model';
import { MapCoordinates, MapPickerComponent } from '../../../shared/components/map-picker/map-picker.component';

@Component({
  selector: 'app-report-issue',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, MapPickerComponent],
  template: `
    <section class="page-header">
      <div class="container">
        <h1 class="fw-bold h2 mb-1"><i class="bi bi-megaphone me-2"></i>Report a Civic Issue</h1>
        <p class="mb-0 small">Pin the exact location, attach an evidence photo, and receive an instant SLA tracking code.</p>
      </div>
    </section>

    <div class="container">
      <div class="row g-4">
        <div class="col-lg-8">
          <form class="civic-card p-4" (ngSubmit)="submit()" #reportForm="ngForm">
            @if (error) {
              <div class="alert alert-danger py-2 small d-flex align-items-center gap-2">
                <i class="bi bi-exclamation-circle-fill"></i>
                <span>{{ error }}</span>
              </div>
            }

            <div class="row g-3">
              <div class="col-md-6">
                <label class="form-label small fw-semibold" for="ward">Ward *</label>
                <select id="ward" name="wardId" class="form-select" [(ngModel)]="wardId" required (change)="onWardChange()">
                  <option [ngValue]="null">Select ward...</option>
                  @for (w of wards; track w.id) {
                    <option [ngValue]="w.id">{{ w.wardNumber }} &mdash; {{ w.name }}</option>
                  }
                </select>
              </div>

              <div class="col-md-6">
                <label class="form-label small fw-semibold" for="category">Category *</label>
                <select id="category" name="categoryId" class="form-select" [(ngModel)]="categoryId" required (change)="runDuplicateCheck()">
                  <option [ngValue]="null">Select category...</option>
                  @for (c of categories; track c.id) {
                    <option [ngValue]="c.id">{{ c.name }} (SLA: {{ c.slaHours }}h &bull; {{ c.departmentName }})</option>
                  }
                </select>
              </div>

              <div class="col-12">
                <label class="form-label small fw-semibold" for="title">Issue Title *</label>
                <input
                  id="title"
                  name="title"
                  type="text"
                  class="form-control"
                  [(ngModel)]="title"
                  (blur)="runDuplicateCheck()"
                  required
                  maxlength="150"
                  placeholder="e.g. Deep pothole causing skidding near Main Market junction" />
              </div>

              <div class="col-12">
                <label class="form-label small fw-semibold" for="description">Detailed Description *</label>
                <textarea
                  id="description"
                  name="description"
                  class="form-control"
                  rows="4"
                  [(ngModel)]="description"
                  required
                  minlength="10"
                  placeholder="Describe the severity, safety risk, and how long this issue has existed..."></textarea>
              </div>

              <div class="col-md-8">
                <label class="form-label small fw-semibold" for="landmark">Address / Nearest Landmark *</label>
                <input
                  id="landmark"
                  name="addressLandmark"
                  type="text"
                  class="form-control"
                  [(ngModel)]="addressLandmark"
                  required
                  maxlength="250"
                  placeholder="e.g. Opposite Central Clock Tower, Lane 2" />
              </div>

              <div class="col-md-4">
                <label class="form-label small fw-semibold" for="priority">Urgency / Priority</label>
                <select id="priority" name="priority" class="form-select" [(ngModel)]="priority">
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                  <option value="Critical">Critical (Safety Hazard)</option>
                </select>
              </div>

              <div class="col-12">
                <label class="form-label small fw-semibold">Pin Exact Location on Map</label>
                <app-map-picker
                  [interactive]="true"
                  [latitude]="latitude"
                  [longitude]="longitude"
                  height="280px"
                  (locationChange)="onLocationPicked($event)" />
                <div class="small text-muted mt-1 tabular-nums">
                  Selected coordinates: {{ latitude | number:'1.5-5' }}, {{ longitude | number:'1.5-5' }}
                </div>
              </div>

              <div class="col-12">
                <label class="form-label small fw-semibold" for="photo">Evidence Photo (JPG / PNG / WEBP, max 5 MB)</label>
                <input
                  id="photo"
                  type="file"
                  class="form-control"
                  accept=".jpg,.jpeg,.png,.webp"
                  (change)="onFileSelected($event)" />
                @if (previewUrl) {
                  <div class="mt-2 position-relative d-inline-block">
                    <img [src]="previewUrl" alt="Selected evidence preview" class="rounded border" style="max-height: 180px;" />
                    <button type="button" class="btn btn-sm btn-danger position-absolute top-0 end-0 m-1" (click)="clearFile()">
                      <i class="bi bi-x"></i>
                    </button>
                  </div>
                }
              </div>
            </div>

            <div class="d-flex justify-content-end gap-2 mt-4 pt-3 border-top">
              <a routerLink="/" class="btn btn-outline-secondary">Cancel</a>
              <button type="submit" class="btn btn-civic-primary px-4" [disabled]="submitting || reportForm.invalid">
                @if (submitting) {
                  <span class="spinner-border spinner-border-sm me-2"></span>Submitting...
                } @else {
                  <i class="bi bi-send-fill me-2"></i>Submit Issue Report
                }
              </button>
            </div>
          </form>
        </div>

        <!-- Sidebar: Duplicate Check + SLA Preview -->
        <div class="col-lg-4">
          @if (selectedCategory) {
            <div class="civic-card p-3 mb-3">
              <h6 class="fw-bold mb-2">
                <i class="bi bi-clock-history me-1 text-primary"></i>Expected SLA Window
              </h6>
              <div class="d-flex align-items-center justify-content-between mb-1">
                <span class="small text-muted">Department</span>
                <span class="small fw-semibold">{{ selectedCategory.departmentName }}</span>
              </div>
              <div class="d-flex align-items-center justify-content-between">
                <span class="small text-muted">Target Response</span>
                <span class="badge bg-primary-subtle text-primary tabular-nums">~{{ estimatedSlaHours }} hours</span>
              </div>
            </div>
          }

          <div class="civic-card p-3">
            <div class="d-flex justify-content-between align-items-center mb-2">
              <h6 class="fw-bold mb-0"><i class="bi bi-layers me-1 text-warning"></i>Duplicate Check</h6>
              <button type="button" class="btn btn-link btn-sm p-0 text-decoration-none" (click)="runDuplicateCheck()" [disabled]="checkingDupes">
                Refresh
              </button>
            </div>
            <p class="small text-muted mb-2">
              We automatically check nearby open reports to prevent duplicate tickets. Upvoting an existing report speeds up prioritization!
            </p>

            @if (checkingDupes) {
              <div class="small text-muted"><span class="spinner-border spinner-border-sm me-1"></span>Checking nearby issues...</div>
            } @else if (duplicates.length > 0) {
              <div class="d-flex flex-column gap-2">
                @for (d of duplicates; track d.id) {
                  <div class="p-2 rounded border bg-warning-subtle border-warning">
                    <div class="d-flex justify-content-between small mb-1">
                      <span class="fw-bold tabular-nums">{{ d.ticketCode }}</span>
                      <span class="badge bg-warning text-dark">{{ d.similarityScore }}% match</span>
                    </div>
                    <div class="small fw-semibold text-dark mb-1">{{ d.title }}</div>
                    <div class="d-flex justify-content-between align-items-center small text-muted">
                      <span>
                        @if (d.distanceMeters != null) { {{ d.distanceMeters }}m away &bull; }
                        {{ d.upvoteCount }} votes
                      </span>
                      <a [routerLink]="['/issues', d.id]" class="fw-semibold text-decoration-none">View &amp; Upvote &rarr;</a>
                    </div>
                  </div>
                }
              </div>
            } @else {
              <div class="small text-success"><i class="bi bi-check-circle me-1"></i>No likely duplicates found so far.</div>
            }
          </div>
        </div>
      </div>
    </div>
  `
})
export class ReportIssueComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly masterData = inject(MasterDataService);
  private readonly issueService = inject(IssueService);
  private readonly router = inject(Router);

  wards: Ward[] = [];
  categories: IssueCategory[] = [];
  duplicates: DuplicateCandidate[] = [];

  wardId: number | null = null;
  categoryId: number | null = null;
  title = '';
  description = '';
  addressLandmark = '';
  priority = 'Medium';
  latitude = 16.2359;
  longitude = 80.0496;

  evidenceFile: File | null = null;
  previewUrl: string | null = null;
  checkingDupes = false;
  submitting = false;
  error = '';

  ngOnInit(): void {
    this.wardId = this.auth.currentUser()?.wardId ?? null;
    this.masterData.getWards().subscribe({
      next: (list) => {
        this.wards = list;
        if (this.wardId) this.onWardChange();
      },
      error: () => {}
    });
    this.masterData.getCategories().subscribe({
      next: (list) => (this.categories = list),
      error: () => {}
    });
  }

  get selectedCategory(): IssueCategory | undefined {
    return this.categories.find((c) => c.id === this.categoryId);
  }

  get estimatedSlaHours(): number {
    const base = this.selectedCategory?.slaHours ?? 48;
    switch (this.priority) {
      case 'Critical': return Math.max(6, Math.round(base * 0.5));
      case 'High': return Math.max(8, Math.round(base * 0.75));
      case 'Low': return Math.round(base * 1.25);
      default: return base;
    }
  }

  onWardChange(): void {
    const ward = this.wards.find((w) => w.id === this.wardId);
    if (ward?.centerLatitude != null && ward?.centerLongitude != null) {
      this.latitude = ward.centerLatitude;
      this.longitude = ward.centerLongitude;
    }
    this.runDuplicateCheck();
  }

  onLocationPicked(coords: MapCoordinates): void {
    this.latitude = coords.latitude;
    this.longitude = coords.longitude;
    this.runDuplicateCheck();
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      this.error = 'Image must be 5 MB or smaller.';
      input.value = '';
      return;
    }

    this.error = '';
    this.evidenceFile = file;
    const reader = new FileReader();
    reader.onload = () => (this.previewUrl = reader.result as string);
    reader.readAsDataURL(file);
  }

  clearFile(): void {
    this.evidenceFile = null;
    this.previewUrl = null;
  }

  runDuplicateCheck(): void {
    if (!this.wardId || !this.categoryId) return;
    this.checkingDupes = true;
    this.issueService.checkDuplicates({
      wardId: this.wardId,
      categoryId: this.categoryId,
      title: this.title,
      latitude: this.latitude,
      longitude: this.longitude
    }).subscribe({
      next: (list) => {
        this.duplicates = list;
        this.checkingDupes = false;
      },
      error: () => {
        this.checkingDupes = false;
      }
    });
  }

  submit(): void {
    if (!this.wardId || !this.categoryId) return;
    this.error = '';
    this.submitting = true;

    const form = new FormData();
    form.append('title', this.title.trim());
    form.append('description', this.description.trim());
    form.append('addressLandmark', this.addressLandmark.trim());
    form.append('wardId', String(this.wardId));
    form.append('categoryId', String(this.categoryId));
    form.append('priority', this.priority);
    form.append('latitude', String(this.latitude));
    form.append('longitude', String(this.longitude));
    if (this.evidenceFile) {
      form.append('evidencePhoto', this.evidenceFile);
    }

    this.issueService.createIssue(form).subscribe({
      next: (created) => this.router.navigate(['/issues', created.id]),
      error: (err) => {
        this.error = err.error?.error ?? 'Failed to submit issue. Please try again.';
        this.submitting = false;
      }
    });
  }
}
