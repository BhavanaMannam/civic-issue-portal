import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { IssueService } from '../../../core/services/issue.service';
import { MasterDataService } from '../../../core/services/master-data.service';
import { AuthService } from '../../../core/services/auth.service';
import { IssueMapMarker, IssueSummary, VoteToggleResponse } from '../../../core/models/issue.model';
import { IssueCategory, Ward } from '../../../core/models/master-data.model';
import { IssueCardComponent } from '../../../shared/components/issue-card/issue-card.component';
import { MapPickerComponent } from '../../../shared/components/map-picker/map-picker.component';

@Component({
  selector: 'app-issue-feed',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, IssueCardComponent, MapPickerComponent],
  template: `
    <section class="page-header">
      <div class="container">
        <div class="row align-items-center g-3">
          <div class="col-lg-8">
            <span class="badge bg-info-subtle text-dark mb-2 fw-semibold">
              <i class="bi bi-broadcast me-1"></i>Municipal Transparency Board
            </span>
            <h1 class="fw-bold display-6 mb-2">Report, Track &amp; Resolve Civic Issues</h1>
            <p class="mb-0 fs-6">
              Browse live neighborhood reports across every ward, upvote urgent issues, and monitor SLA resolution progress in real time.
            </p>
          </div>
          <div class="col-lg-4 text-lg-end">
            <a [routerLink]="auth.isAuthenticated() ? '/report' : '/auth/login'" class="btn btn-warning btn-lg fw-semibold text-dark shadow-sm">
              <i class="bi bi-plus-circle-fill me-2"></i>Report an Issue
            </a>
          </div>
        </div>
      </div>
    </section>

    <div class="container">
      <!-- Filter Toolbar -->
      <div class="civic-card p-3 mb-4">
        <div class="row g-2 align-items-end">
          <div class="col-md-4 col-lg-3">
            <label class="form-label small fw-semibold text-muted mb-1">Search</label>
            <div class="input-group input-group-sm">
              <span class="input-group-text bg-white"><i class="bi bi-search text-muted"></i></span>
              <input
                type="text"
                class="form-control"
                placeholder="Ticket, title, landmark..."
                [(ngModel)]="search"
                (keyup.enter)="applyFilters()" />
            </div>
          </div>

          <div class="col-6 col-md-4 col-lg-2">
            <label class="form-label small fw-semibold text-muted mb-1">Ward</label>
            <select class="form-select form-select-sm" [(ngModel)]="wardId" (change)="applyFilters()">
              <option [ngValue]="null">All Wards</option>
              @for (w of wards; track w.id) {
                <option [ngValue]="w.id">{{ w.wardNumber }} - {{ w.name }}</option>
              }
            </select>
          </div>

          <div class="col-6 col-md-4 col-lg-2">
            <label class="form-label small fw-semibold text-muted mb-1">Category</label>
            <select class="form-select form-select-sm" [(ngModel)]="categoryId" (change)="applyFilters()">
              <option [ngValue]="null">All Categories</option>
              @for (c of categories; track c.id) {
                <option [ngValue]="c.id">{{ c.name }}</option>
              }
            </select>
          </div>

          <div class="col-6 col-md-4 col-lg-2">
            <label class="form-label small fw-semibold text-muted mb-1">Status</label>
            <select class="form-select form-select-sm" [(ngModel)]="status" (change)="applyFilters()">
              <option value="">All Statuses</option>
              <option value="Submitted">Submitted</option>
              <option value="Triaged">Triaged</option>
              <option value="Assigned">Assigned</option>
              <option value="InProgress">In Progress</option>
              <option value="Resolved">Resolved</option>
              <option value="Closed">Closed</option>
              <option value="Reopened">Reopened</option>
              <option value="Duplicate">Duplicate</option>
            </select>
          </div>

          <div class="col-6 col-md-4 col-lg-1">
            <label class="form-label small fw-semibold text-muted mb-1">Sort</label>
            <select class="form-select form-select-sm" [(ngModel)]="sortBy" (change)="applyFilters()">
              <option value="newest">Newest</option>
              <option value="votes">Top Voted</option>
              <option value="sla">SLA Urgent</option>
              <option value="priority">Priority</option>
            </select>
          </div>

          <div class="col-md-4 col-lg-2 d-flex gap-2">
            <button type="button" class="btn btn-sm btn-civic-primary flex-grow-1" (click)="applyFilters()">
              Filter
            </button>
            <button type="button" class="btn btn-sm btn-outline-secondary" (click)="resetFilters()" title="Reset filters">
              <i class="bi bi-arrow-counterclockwise"></i>
            </button>
          </div>
        </div>

        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-3 pt-2 border-top">
          <div class="d-flex flex-wrap align-items-center gap-3">
            <div class="form-check form-switch mb-0">
              <input
                class="form-check-input"
                type="checkbox"
                id="overdueSwitch"
                [(ngModel)]="overdueOnly"
                (change)="applyFilters()" />
              <label class="form-check-label small fw-medium text-danger" for="overdueSwitch">
                <i class="bi bi-alarm-fill me-1"></i>Overdue SLA Only
              </label>
            </div>
            <select class="form-select form-select-sm" style="width:auto;" [(ngModel)]="priority" (change)="applyFilters()" aria-label="Priority filter">
              <option value="">All Priorities</option>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
            <span class="small text-muted tabular-nums">
              Showing <strong>{{ issues.length }}</strong> of <strong>{{ totalCount }}</strong> issues
            </span>
          </div>

          <div class="btn-group btn-group-sm" role="group" aria-label="View mode">
            <button type="button" class="btn" [ngClass]="viewMode === 'grid' ? 'btn-dark' : 'btn-outline-secondary'" (click)="switchView('grid')">
              <i class="bi bi-grid-3x3-gap me-1"></i>Cards
            </button>
            <button type="button" class="btn" [ngClass]="viewMode === 'map' ? 'btn-dark' : 'btn-outline-secondary'" (click)="switchView('map')">
              <i class="bi bi-map me-1"></i>Map
            </button>
          </div>
        </div>
      </div>

      <!-- Content -->
      @if (loading) {
        <div class="text-center py-5">
          <div class="spinner-border text-primary mb-2"></div>
          <div class="small text-muted">Loading civic reports...</div>
        </div>
      } @else if (error) {
        <div class="alert alert-danger d-flex align-items-center justify-content-between">
          <span><i class="bi bi-wifi-off me-2"></i>{{ error }}</span>
          <button type="button" class="btn btn-sm btn-outline-danger" (click)="loadIssues()">Retry</button>
        </div>
      } @else if (issues.length === 0) {
        <div class="civic-card empty-state">
          <i class="bi bi-inboxes"></i>
          <h5 class="fw-semibold text-dark">No matching issues found</h5>
          <p class="small mb-3">Try clearing your filters or search term to browse all neighborhood issues.</p>
          <button type="button" class="btn btn-sm btn-outline-primary" (click)="resetFilters()">Reset Filters</button>
        </div>
      } @else if (viewMode === 'map') {
        <div class="civic-card p-3 mb-4">
          <div class="d-flex justify-content-between align-items-center mb-2">
            <h6 class="fw-bold mb-0"><i class="bi bi-geo-alt-fill text-danger me-1"></i>Spatial Issue Map ({{ mapMarkers.length }} pinned)</h6>
            <span class="small text-muted">Click any marker to inspect the report</span>
          </div>
          <app-map-picker
            [interactive]="false"
            [markers]="mapMarkers"
            height="480px"
            (markerClick)="openIssue($event)" />
        </div>
      } @else {
        <div class="row g-3 mb-4">
          @for (issue of issues; track issue.id) {
            <div class="col-md-6 col-xl-4">
              <app-issue-card [issue]="issue" (voted)="onVoted($event)" />
            </div>
          }
        </div>

        @if (totalPages > 1) {
          <nav class="d-flex justify-content-center" aria-label="Pagination">
            <ul class="pagination pagination-sm mb-0">
              <li class="page-item" [class.disabled]="page <= 1">
                <button class="page-link" type="button" (click)="goToPage(page - 1)">Previous</button>
              </li>
              @for (p of pagesArray; track p) {
                <li class="page-item" [class.active]="p === page">
                  <button class="page-link" type="button" (click)="goToPage(p)">{{ p }}</button>
                </li>
              }
              <li class="page-item" [class.disabled]="page >= totalPages">
                <button class="page-link" type="button" (click)="goToPage(page + 1)">Next</button>
              </li>
            </ul>
          </nav>
        }
      }
    </div>
  `
})
export class IssueFeedComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly issueService = inject(IssueService);
  private readonly masterData = inject(MasterDataService);
  private readonly router = inject(Router);

  wards: Ward[] = [];
  categories: IssueCategory[] = [];
  issues: IssueSummary[] = [];
  apiMapMarkers: IssueMapMarker[] = [];

  search = '';
  wardId: number | null = null;
  categoryId: number | null = null;
  status = '';
  priority = '';
  sortBy = 'newest';
  overdueOnly = false;
  viewMode: 'grid' | 'map' = 'grid';

  page = 1;
  pageSize = 12;
  totalCount = 0;
  totalPages = 1;
  loading = false;
  error = '';

  ngOnInit(): void {
    this.masterData.getWards().subscribe({ next: (w) => (this.wards = w), error: () => {} });
    this.masterData.getCategories().subscribe({ next: (c) => (this.categories = c), error: () => {} });
    this.loadIssues();
  }

  get mapMarkers() {
    if (this.apiMapMarkers.length > 0) {
      return this.apiMapMarkers.map((m) => ({
        id: m.id,
        title: m.title,
        ticketCode: m.ticketCode,
        lat: m.latitude,
        lng: m.longitude,
        color: m.isOverdue ? '#dc2626' : m.categoryColor
      }));
    }
    return this.issues
      .filter((i) => i.latitude != null && i.longitude != null)
      .map((i) => ({
        id: i.id,
        title: i.title,
        ticketCode: i.ticketCode,
        lat: i.latitude!,
        lng: i.longitude!,
        color: i.isOverdue ? '#dc2626' : i.categoryColor
      }));
  }

  get pagesArray(): number[] {
    return Array.from({ length: this.totalPages }, (_, idx) => idx + 1);
  }

  switchView(mode: 'grid' | 'map'): void {
    this.viewMode = mode;
    if (mode === 'map') {
      this.loadMapMarkers();
    }
  }

  applyFilters(): void {
    this.page = 1;
    this.loadIssues();
    if (this.viewMode === 'map') {
      this.loadMapMarkers();
    }
  }

  resetFilters(): void {
    this.search = '';
    this.wardId = null;
    this.categoryId = null;
    this.status = '';
    this.priority = '';
    this.sortBy = 'newest';
    this.overdueOnly = false;
    this.page = 1;
    this.loadIssues();
    if (this.viewMode === 'map') {
      this.loadMapMarkers();
    }
  }

  goToPage(p: number): void {
    if (p < 1 || p > this.totalPages || p === this.page) return;
    this.page = p;
    this.loadIssues();
  }

  loadIssues(): void {
    this.loading = true;
    this.error = '';
    this.issueService.getIssues({
      search: this.search.trim() || undefined,
      wardId: this.wardId,
      categoryId: this.categoryId,
      status: this.status || undefined,
      priority: this.priority || undefined,
      overdueOnly: this.overdueOnly,
      sortBy: this.sortBy,
      page: this.page,
      pageSize: this.pageSize
    }).subscribe({
      next: (res) => {
        this.issues = res.items;
        this.totalCount = res.totalCount;
        this.totalPages = res.totalPages;
        this.loading = false;
      },
      error: (err) => {
        this.error = err.error?.error ?? 'Could not reach the backend API. Ensure CivicPortal.API is running on http://localhost:5000.';
        this.loading = false;
      }
    });
  }

  loadMapMarkers(): void {
    this.issueService.getMapMarkers({
      wardId: this.wardId,
      categoryId: this.categoryId,
      status: this.status || undefined,
      overdueOnly: this.overdueOnly
    }).subscribe({
      next: (list) => (this.apiMapMarkers = list),
      error: () => {}
    });
  }

  onVoted(res: VoteToggleResponse): void {
    this.issues = this.issues.map((i) =>
      i.id === res.issueId ? { ...i, upvoteCount: res.upvoteCount, hasUpvoted: res.hasUpvoted } : i
    );
  }

  openIssue(issueId: number): void {
    this.router.navigate(['/issues', issueId]);
  }
}
