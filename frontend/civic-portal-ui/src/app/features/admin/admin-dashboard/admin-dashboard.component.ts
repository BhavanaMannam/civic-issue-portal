import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild,
  inject
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Chart, registerables } from 'chart.js';
import { AnalyticsService } from '../../../core/services/analytics.service';
import { AuthService } from '../../../core/services/auth.service';
import { IssueService } from '../../../core/services/issue.service';
import { MasterDataService } from '../../../core/services/master-data.service';
import { IssueSummary } from '../../../core/models/issue.model';
import { OfficerSummary } from '../../../core/models/auth.model';
import { AdminAnalytics, IssueCategory, Ward } from '../../../core/models/master-data.model';
import { SlaBadgeComponent } from '../../../shared/components/sla-badge/sla-badge.component';

Chart.register(...registerables);

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, SlaBadgeComponent],
  template: `
    <section class="page-header">
      <div class="container d-flex flex-wrap justify-content-between align-items-center gap-3">
        <div>
          <h1 class="fw-bold h2 mb-1"><i class="bi bi-graph-up-arrow me-2"></i>Municipal Analytics &amp; Administration</h1>
          <p class="mb-0 small">Triage incoming tickets, assign officers, monitor SLA compliance, manage master data, and export CSV reports.</p>
        </div>
        <div class="d-flex flex-wrap gap-2 align-items-center">
          <a routerLink="/officer/queue" class="btn btn-outline-light btn-sm">
            <i class="bi bi-kanban me-1"></i>Dispatch Queue
          </a>
        </div>
      </div>
    </section>

    <div class="container">
      @if (loading) {
        <div class="text-center py-5"><div class="spinner-border text-primary"></div></div>
      } @else if (error || !analytics) {
        <div class="alert alert-danger">{{ error || 'Unable to load analytics.' }}</div>
      } @else {
        <!-- KPI Row -->
        <div class="row g-3 mb-4">
          <div class="col-6 col-lg-3">
            <div class="kpi-tile">
              <div class="kpi-label">Total Reports</div>
              <div class="kpi-value">{{ analytics.totalIssues }}</div>
              <div class="small text-muted mt-1">{{ analytics.openIssues }} open &bull; {{ analytics.unassignedIssues }} unassigned</div>
            </div>
          </div>
          <div class="col-6 col-lg-3">
            <div class="kpi-tile">
              <div class="kpi-label">SLA Compliance</div>
              <div class="kpi-value" [ngClass]="analytics.slaCompliancePercent >= 80 ? 'text-success' : 'text-warning'">
                {{ analytics.slaCompliancePercent }}%
              </div>
              <div class="small text-danger mt-1 fw-medium">{{ analytics.overdueIssues }} overdue &bull; {{ analytics.atRiskIssues }} due soon</div>
            </div>
          </div>
          <div class="col-6 col-lg-3">
            <div class="kpi-tile">
              <div class="kpi-label">Avg Resolution Time</div>
              <div class="kpi-value">{{ analytics.averageResolutionHours }}h</div>
              <div class="small text-muted mt-1">{{ analytics.resolvedIssues + analytics.closedIssues }} resolved / closed</div>
            </div>
          </div>
          <div class="col-6 col-lg-3">
            <div class="kpi-tile">
              <div class="kpi-label">Citizen Satisfaction</div>
              <div class="kpi-value text-warning">
                {{ analytics.averageCitizenRating }} <i class="bi bi-star-fill fs-5"></i>
              </div>
              <div class="small text-muted mt-1">Across {{ analytics.totalRatings }} ratings</div>
            </div>
          </div>
        </div>

        <!-- Filtered CSV Export Strip -->
        <div class="civic-card p-3 mb-4">
          <div class="row g-2 align-items-end">
            <div class="col-md-3">
              <label class="form-label small fw-semibold text-muted mb-1">Export Ward</label>
              <select class="form-select form-select-sm" [(ngModel)]="exportWardId">
                <option [ngValue]="null">All Wards</option>
                @for (w of wards; track w.id) {
                  <option [ngValue]="w.id">{{ w.wardNumber }} - {{ w.name }}</option>
                }
              </select>
            </div>
            <div class="col-md-3">
              <label class="form-label small fw-semibold text-muted mb-1">Export Category</label>
              <select class="form-select form-select-sm" [(ngModel)]="exportCategoryId">
                <option [ngValue]="null">All Categories</option>
                @for (c of categories; track c.id) {
                  <option [ngValue]="c.id">{{ c.name }}</option>
                }
              </select>
            </div>
            <div class="col-md-3">
              <label class="form-label small fw-semibold text-muted mb-1">Export Status</label>
              <select class="form-select form-select-sm" [(ngModel)]="exportStatus">
                <option value="">All Statuses</option>
                <option value="Submitted">Submitted</option>
                <option value="Triaged">Triaged</option>
                <option value="Assigned">Assigned</option>
                <option value="InProgress">InProgress</option>
                <option value="Resolved">Resolved</option>
                <option value="Closed">Closed</option>
                <option value="Reopened">Reopened</option>
                <option value="Duplicate">Duplicate</option>
              </select>
            </div>
            <div class="col-md-3">
              <button type="button" class="btn btn-sm btn-warning fw-semibold text-dark w-100" (click)="exportCsv()" [disabled]="exporting">
                <i class="bi bi-download me-1"></i>{{ exporting ? 'Exporting...' : 'Download Filtered CSV' }}
              </button>
            </div>
          </div>
        </div>

        <!-- Triage Queue Table -->
        <div class="civic-card p-3 mb-4">
          <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <div>
              <h6 class="fw-bold mb-0"><i class="bi bi-funnel-fill me-2 text-primary"></i>Incoming Triage &amp; Assignment</h6>
              <div class="small text-muted">Assign priority and field officers, or link duplicate tickets to a master report.</div>
            </div>
            <button type="button" class="btn btn-sm btn-outline-secondary" (click)="loadTriageQueue()">
              <i class="bi bi-arrow-clockwise me-1"></i>Refresh
            </button>
          </div>

          @if (triageMsg) {
            <div class="alert alert-success py-2 small">{{ triageMsg }}</div>
          }

          <div class="table-responsive">
            <table class="table table-hover align-middle small mb-0">
              <thead class="table-light text-uppercase text-muted">
                <tr>
                  <th>Ticket</th>
                  <th>Issue &amp; Ward</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>SLA</th>
                  <th>Officer</th>
                  <th class="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                @for (issue of triageIssues; track issue.id) {
                  <tr>
                    <td>
                      <a [routerLink]="['/issues', issue.id]" class="fw-bold text-decoration-none tabular-nums">{{ issue.ticketCode }}</a>
                      <div class="text-muted">{{ issue.categoryName }}</div>
                    </td>
                    <td>
                      <div class="fw-semibold text-dark">{{ issue.title }}</div>
                      <div class="text-muted">{{ issue.wardNumber }} &bull; {{ issue.addressLandmark }}</div>
                    </td>
                    <td>
                      <span class="priority-pill" [ngClass]="'priority-' + issue.priority.toLowerCase()">{{ issue.priority }}</span>
                    </td>
                    <td>
                      <span class="status-pill" [ngClass]="'status-' + issue.status.toLowerCase()">{{ issue.status }}</span>
                    </td>
                    <td>
                      <app-sla-badge
                        [slaStatus]="issue.slaStatus"
                        [remainingHours]="issue.slaRemainingHours"
                        [dueAt]="issue.slaDueAt" />
                    </td>
                    <td>{{ issue.assignedOfficerName || 'Unassigned' }}</td>
                    <td class="text-end text-nowrap">
                      <button type="button" class="btn btn-sm btn-civic-primary me-1" (click)="openAssignModal(issue)">
                        Triage / Assign
                      </button>
                      <button type="button" class="btn btn-sm btn-outline-secondary" (click)="openDuplicateModal(issue)">
                        Duplicate
                      </button>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="7" class="text-center text-muted py-3">All incoming issues are triaged and assigned.</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>

        <!-- Charts Row 1 -->
        <div class="row g-4 mb-4">
          <div class="col-lg-8">
            <div class="civic-card p-3 h-100">
              <h6 class="fw-bold mb-3">14-Day Reported vs Resolved Trend</h6>
              <div style="height: 260px;"><canvas #trendCanvas></canvas></div>
            </div>
          </div>
          <div class="col-lg-4">
            <div class="civic-card p-3 h-100">
              <h6 class="fw-bold mb-3">Issues by Status</h6>
              <div style="height: 260px;"><canvas #statusCanvas></canvas></div>
            </div>
          </div>
        </div>

        <!-- Charts Row 2 -->
        <div class="row g-4 mb-4">
          <div class="col-lg-6">
            <div class="civic-card p-3 h-100">
              <h6 class="fw-bold mb-3">Volume &amp; Overdue by Category</h6>
              <div style="height: 260px;"><canvas #categoryCanvas></canvas></div>
            </div>
          </div>
          <div class="col-lg-6">
            <div class="civic-card p-3 h-100">
              <h6 class="fw-bold mb-3">Issues by Ward</h6>
              <div style="height: 260px;"><canvas #wardCanvas></canvas></div>
            </div>
          </div>
        </div>

        <!-- Officer Performance Table -->
        <div class="civic-card p-3 mb-4">
          <h6 class="fw-bold mb-3"><i class="bi bi-people me-2 text-primary"></i>Field Officer Performance</h6>
          <div class="table-responsive">
            <table class="table table-hover align-middle mb-0 small">
              <thead class="table-light text-uppercase text-muted">
                <tr>
                  <th>Officer</th>
                  <th>Department</th>
                  <th class="text-center">Active</th>
                  <th class="text-center">Resolved</th>
                  <th class="text-center">Overdue</th>
                  <th class="text-center">Avg Time</th>
                  <th class="text-center">Avg Rating</th>
                </tr>
              </thead>
              <tbody>
                @for (o of analytics.officerPerformance; track o.officerId) {
                  <tr>
                    <td class="fw-semibold text-dark">{{ o.officerName }}</td>
                    <td class="text-muted">{{ o.department }}</td>
                    <td class="text-center tabular-nums">{{ o.activeCount }}</td>
                    <td class="text-center tabular-nums text-success fw-semibold">{{ o.resolvedCount }}</td>
                    <td class="text-center tabular-nums" [class.text-danger]="o.overdueCount > 0" [class.fw-bold]="o.overdueCount > 0">
                      {{ o.overdueCount }}
                    </td>
                    <td class="text-center tabular-nums">{{ o.avgResolutionHours }}h</td>
                    <td class="text-center tabular-nums">
                      @if (o.avgRating > 0) {
                        <span class="badge bg-warning-subtle text-dark">{{ o.avgRating }} <i class="bi bi-star-fill text-warning"></i></span>
                      } @else {
                        <span class="text-muted">&mdash;</span>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>

        <!-- Master Data Management Tabs -->
        <div class="civic-card p-3">
          <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <h6 class="fw-bold mb-0"><i class="bi bi-database-gear me-2 text-primary"></i>Master Data Management</h6>
            <div class="btn-group btn-group-sm">
              <button type="button" class="btn" [ngClass]="adminTab === 'wards' ? 'btn-dark' : 'btn-outline-secondary'" (click)="adminTab = 'wards'">
                Wards ({{ wards.length }})
              </button>
              <button type="button" class="btn" [ngClass]="adminTab === 'categories' ? 'btn-dark' : 'btn-outline-secondary'" (click)="adminTab = 'categories'">
                Categories &amp; SLA ({{ categories.length }})
              </button>
            </div>
          </div>

          @if (masterMsg) {
            <div class="alert alert-success py-2 small">{{ masterMsg }}</div>
          }

          @if (adminTab === 'wards') {
            <form class="row g-2 mb-3" (ngSubmit)="addWard()">
              <div class="col-md-2">
                <input class="form-control form-control-sm" [(ngModel)]="newWard.wardNumber" name="wardNumber" placeholder="W-06" required />
              </div>
              <div class="col-md-4">
                <input class="form-control form-control-sm" [(ngModel)]="newWard.name" name="wardName" placeholder="Ward name" required />
              </div>
              <div class="col-md-4">
                <input class="form-control form-control-sm" [(ngModel)]="newWard.zoneName" name="zoneName" placeholder="Zone name" required />
              </div>
              <div class="col-md-2">
                <button type="submit" class="btn btn-sm btn-civic-primary w-100">Add Ward</button>
              </div>
            </form>
            <div class="table-responsive">
              <table class="table table-sm align-middle small mb-0">
                <thead class="table-light">
                  <tr><th>Number</th><th>Name</th><th>Zone</th><th class="text-center">Open Issues</th><th>Status</th></tr>
                </thead>
                <tbody>
                  @for (w of wards; track w.id) {
                    <tr>
                      <td class="fw-bold tabular-nums">{{ w.wardNumber }}</td>
                      <td>{{ w.name }}</td>
                      <td class="text-muted">{{ w.zoneName }}</td>
                      <td class="text-center tabular-nums">{{ w.openIssueCount }}</td>
                      <td>
                        <button type="button" class="btn btn-sm py-0 px-2" [ngClass]="w.isActive ? 'btn-outline-success' : 'btn-outline-secondary'" (click)="toggleWard(w)">
                          {{ w.isActive ? 'Active' : 'Inactive' }}
                        </button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          } @else {
            <form class="row g-2 mb-3" (ngSubmit)="addCategory()">
              <div class="col-md-3">
                <input class="form-control form-control-sm" [(ngModel)]="newCat.name" name="catName" placeholder="Category name" required />
              </div>
              <div class="col-md-3">
                <input class="form-control form-control-sm" [(ngModel)]="newCat.departmentName" name="deptName" placeholder="Department" required />
              </div>
              <div class="col-md-2">
                <input type="number" class="form-control form-control-sm" [(ngModel)]="newCat.slaHours" name="slaHours" min="1" max="720" placeholder="SLA hrs" required />
              </div>
              <div class="col-md-2">
                <input type="color" class="form-control form-control-sm form-control-color w-100" [(ngModel)]="newCat.colorHex" name="colorHex" title="Category color" />
              </div>
              <div class="col-md-2">
                <button type="submit" class="btn btn-sm btn-civic-primary w-100">Add Category</button>
              </div>
            </form>
            <div class="table-responsive">
              <table class="table table-sm align-middle small mb-0">
                <thead class="table-light">
                  <tr><th>Category</th><th>Department</th><th class="text-center">SLA Hours</th><th class="text-center">Open Issues</th><th class="text-end">Action</th></tr>
                </thead>
                <tbody>
                  @for (c of categories; track c.id) {
                    <tr>
                      <td>
                        <span class="badge me-2" [style.background]="c.colorHex">&nbsp;</span>
                        <strong>{{ c.name }}</strong>
                      </td>
                      <td class="text-muted">{{ c.departmentName }}</td>
                      <td class="text-center tabular-nums">
                        @if (editingCatId === c.id) {
                          <input type="number" class="form-control form-control-sm d-inline-block text-center" style="width:76px;" min="1" max="720" [(ngModel)]="editingCatSla" />
                        } @else {
                          {{ c.slaHours }}h
                        }
                      </td>
                      <td class="text-center tabular-nums">{{ c.openIssueCount }}</td>
                      <td class="text-end">
                        @if (editingCatId === c.id) {
                          <button type="button" class="btn btn-sm btn-success py-0 px-2 me-1" (click)="saveCategorySla(c)">Save</button>
                          <button type="button" class="btn btn-sm btn-outline-secondary py-0 px-2" (click)="editingCatId = null">Cancel</button>
                        } @else {
                          <button type="button" class="btn btn-sm btn-outline-primary py-0 px-2" (click)="startEditCategory(c)">Edit SLA</button>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </div>
      }
    </div>

    <!-- Assign / Triage Modal -->
    @if (assignIssue) {
      <div class="modal d-block bg-dark bg-opacity-50" tabindex="-1">
        <div class="modal-dialog modal-dialog-centered">
          <div class="modal-content">
            <div class="modal-header">
              <h6 class="modal-title fw-bold">Triage &amp; Assign &mdash; {{ assignIssue.ticketCode }}</h6>
              <button type="button" class="btn-close" (click)="assignIssue = null"></button>
            </div>
            <div class="modal-body">
              <p class="small text-muted mb-3">{{ assignIssue.title }}</p>
              <div class="mb-3">
                <label class="form-label small fw-semibold">Priority</label>
                <select class="form-select" [(ngModel)]="assignPriority">
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                  <option value="Critical">Critical</option>
                </select>
              </div>
              <div class="mb-3">
                <label class="form-label small fw-semibold">Field Officer</label>
                <select class="form-select" [(ngModel)]="assignOfficerId">
                  <option [ngValue]="null">Choose officer...</option>
                  @for (o of officers; track o.id) {
                    <option [ngValue]="o.id">{{ o.fullName }} ({{ o.department }} &bull; {{ o.activeAssignedCount }} active)</option>
                  }
                </select>
              </div>
              <div class="mb-2">
                <label class="form-label small fw-semibold">Triage Note</label>
                <input type="text" class="form-control" [(ngModel)]="assignNotes" placeholder="Optional dispatch instructions" />
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-sm btn-outline-secondary" (click)="assignIssue = null">Cancel</button>
              <button type="button" class="btn btn-sm btn-civic-primary" [disabled]="!assignOfficerId" (click)="confirmAssign()">
                Assign Officer
              </button>
            </div>
          </div>
        </div>
      </div>
    }

    <!-- Duplicate Link Modal -->
    @if (dupIssue) {
      <div class="modal d-block bg-dark bg-opacity-50" tabindex="-1">
        <div class="modal-dialog modal-dialog-centered">
          <div class="modal-content">
            <div class="modal-header">
              <h6 class="modal-title fw-bold">Mark Duplicate &mdash; {{ dupIssue.ticketCode }}</h6>
              <button type="button" class="btn-close" (click)="dupIssue = null"></button>
            </div>
            <div class="modal-body">
              <p class="small text-muted mb-3">Link <strong>{{ dupIssue.title }}</strong> to an existing master ticket ID.</p>
              <div class="mb-3">
                <label class="form-label small fw-semibold">Master Issue ID</label>
                <input type="number" class="form-control" [(ngModel)]="dupParentId" placeholder="e.g. 1" />
              </div>
              <div class="mb-2">
                <label class="form-label small fw-semibold">Notes (Optional)</label>
                <input type="text" class="form-control" [(ngModel)]="dupNotes" placeholder="Reason for merging as duplicate" />
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-sm btn-outline-secondary" (click)="dupIssue = null">Cancel</button>
              <button type="button" class="btn btn-sm btn-danger" [disabled]="!dupParentId" (click)="confirmDuplicate()">
                Mark as Duplicate
              </button>
            </div>
          </div>
        </div>
      </div>
    }
  `
})
export class AdminDashboardComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('trendCanvas') trendCanvas?: ElementRef<HTMLCanvasElement>;
  @ViewChild('statusCanvas') statusCanvas?: ElementRef<HTMLCanvasElement>;
  @ViewChild('categoryCanvas') categoryCanvas?: ElementRef<HTMLCanvasElement>;
  @ViewChild('wardCanvas') wardCanvas?: ElementRef<HTMLCanvasElement>;

  private readonly analyticsService = inject(AnalyticsService);
  private readonly auth = inject(AuthService);
  private readonly issueService = inject(IssueService);
  private readonly masterData = inject(MasterDataService);

  analytics: AdminAnalytics | null = null;
  wards: Ward[] = [];
  categories: IssueCategory[] = [];
  officers: OfficerSummary[] = [];
  triageIssues: IssueSummary[] = [];

  loading = true;
  error = '';
  exporting = false;
  adminTab: 'wards' | 'categories' = 'wards';
  masterMsg = '';
  triageMsg = '';

  exportWardId: number | null = null;
  exportCategoryId: number | null = null;
  exportStatus = '';

  newWard = { wardNumber: '', name: '', zoneName: '' };
  newCat = { name: '', departmentName: '', slaHours: 24, iconClass: 'bi-exclamation-circle', colorHex: '#1d5d9b' };
  editingCatId: number | null = null;
  editingCatSla = 24;

  assignIssue: IssueSummary | null = null;
  assignOfficerId: number | null = null;
  assignPriority = 'Medium';
  assignNotes = '';

  dupIssue: IssueSummary | null = null;
  dupParentId: number | null = null;
  dupNotes = '';

  private charts: Chart[] = [];
  private viewReady = false;

  ngOnInit(): void {
    this.loadAll();
  }

  ngAfterViewInit(): void {
    this.viewReady = true;
    this.renderCharts();
  }

  ngOnDestroy(): void {
    this.destroyCharts();
  }

  loadAll(): void {
    this.loading = true;
    this.analyticsService.getAnalytics().subscribe({
      next: (data) => {
        this.analytics = data;
        this.loading = false;
        setTimeout(() => this.renderCharts(), 50);
      },
      error: (err) => {
        this.error = err.error?.error ?? 'Failed to load analytics.';
        this.loading = false;
      }
    });

    this.masterData.getWards(true).subscribe({ next: (w) => (this.wards = w), error: () => {} });
    this.masterData.getCategories(true).subscribe({ next: (c) => (this.categories = c), error: () => {} });
    this.auth.getOfficers().subscribe({ next: (o) => (this.officers = o), error: () => {} });
    this.loadTriageQueue();
  }

  loadTriageQueue(): void {
    this.issueService.getOfficerQueue(undefined, false, false).subscribe({
      next: (list) => {
        this.triageIssues = list.filter((i) => ['Submitted', 'Triaged', 'Reopened'].includes(i.status));
      },
      error: () => {}
    });
  }

  openAssignModal(issue: IssueSummary): void {
    this.assignIssue = issue;
    this.assignOfficerId = issue.assignedOfficerId ?? null;
    this.assignPriority = issue.priority;
    this.assignNotes = '';
  }

  confirmAssign(): void {
    if (!this.assignIssue || !this.assignOfficerId) return;
    const code = this.assignIssue.ticketCode;
    this.issueService.assignOfficer(this.assignIssue.id, this.assignOfficerId, this.assignPriority, this.assignNotes).subscribe({
      next: () => {
        this.triageMsg = `${code} triaged and assigned successfully.`;
        this.assignIssue = null;
        this.loadAll();
      },
      error: (err) => (this.error = err.error?.error ?? 'Assignment failed.')
    });
  }

  openDuplicateModal(issue: IssueSummary): void {
    this.dupIssue = issue;
    this.dupParentId = null;
    this.dupNotes = '';
  }

  confirmDuplicate(): void {
    if (!this.dupIssue || !this.dupParentId) return;
    const code = this.dupIssue.ticketCode;
    this.issueService.linkDuplicate(this.dupIssue.id, this.dupParentId, this.dupNotes || undefined).subscribe({
      next: () => {
        this.triageMsg = `${code} marked as duplicate of #${this.dupParentId}.`;
        this.dupIssue = null;
        this.loadAll();
      },
      error: (err) => (this.error = err.error?.error ?? 'Failed to mark duplicate.')
    });
  }

  exportCsv(): void {
    this.exporting = true;
    this.analyticsService.exportCsv(this.exportWardId, this.exportCategoryId, this.exportStatus || undefined).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `civic-issues-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        window.URL.revokeObjectURL(url);
        this.exporting = false;
      },
      error: () => {
        this.exporting = false;
      }
    });
  }

  addWard(): void {
    if (!this.newWard.wardNumber || !this.newWard.name || !this.newWard.zoneName) return;
    this.masterData.createWard(this.newWard).subscribe({
      next: (ward) => {
        this.wards = [...this.wards, ward];
        this.newWard = { wardNumber: '', name: '', zoneName: '' };
        this.masterMsg = `Ward ${ward.wardNumber} created successfully.`;
      },
      error: (err) => (this.error = err.error?.error ?? 'Could not create ward.')
    });
  }

  toggleWard(ward: Ward): void {
    this.masterData.toggleWardActive(ward.id).subscribe({
      next: (res) => {
        this.wards = this.wards.map((w) => (w.id === res.id ? { ...w, isActive: res.isActive } : w));
      }
    });
  }

  addCategory(): void {
    if (!this.newCat.name || !this.newCat.departmentName) return;
    this.masterData.createCategory({ ...this.newCat, description: '' }).subscribe({
      next: (cat) => {
        this.categories = [...this.categories, cat];
        this.newCat = { name: '', departmentName: '', slaHours: 24, iconClass: 'bi-exclamation-circle', colorHex: '#1d5d9b' };
        this.masterMsg = `Category '${cat.name}' created successfully.`;
      },
      error: (err) => (this.error = err.error?.error ?? 'Could not create category.')
    });
  }

  startEditCategory(cat: IssueCategory): void {
    this.editingCatId = cat.id;
    this.editingCatSla = cat.slaHours;
  }

  saveCategorySla(cat: IssueCategory): void {
    this.masterData.updateCategory(cat.id, {
      name: cat.name,
      departmentName: cat.departmentName,
      description: cat.description ?? '',
      slaHours: this.editingCatSla,
      iconClass: cat.iconClass,
      colorHex: cat.colorHex,
      isActive: cat.isActive
    }).subscribe({
      next: (updated) => {
        this.categories = this.categories.map((c) => (c.id === updated.id ? updated : c));
        this.editingCatId = null;
        this.masterMsg = `Updated SLA for '${updated.name}' to ${updated.slaHours}h.`;
      },
      error: (err) => (this.error = err.error?.error ?? 'Failed to update category SLA.')
    });
  }

  private renderCharts(): void {
    if (!this.viewReady || !this.analytics) return;
    this.destroyCharts();

    if (this.trendCanvas) {
      this.charts.push(new Chart(this.trendCanvas.nativeElement, {
        type: 'line',
        data: {
          labels: this.analytics.last14DaysTrend.map((d) => d.date),
          datasets: [
            {
              label: 'Reported',
              data: this.analytics.last14DaysTrend.map((d) => d.reported),
              borderColor: '#1d5d9b',
              backgroundColor: 'rgba(29, 93, 155, 0.12)',
              tension: 0.35,
              fill: true
            },
            {
              label: 'Resolved',
              data: this.analytics.last14DaysTrend.map((d) => d.resolved),
              borderColor: '#16a34a',
              backgroundColor: 'rgba(22, 163, 74, 0.12)',
              tension: 0.35,
              fill: true
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { position: 'top' } },
          scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
        }
      }));
    }

    if (this.statusCanvas) {
      this.charts.push(new Chart(this.statusCanvas.nativeElement, {
        type: 'doughnut',
        data: {
          labels: this.analytics.byStatus.map((s) => s.label),
          datasets: [{
            data: this.analytics.byStatus.map((s) => s.count),
            backgroundColor: this.analytics.byStatus.map((s) => s.colorHex ?? '#64748b'),
            borderWidth: 2,
            borderColor: '#ffffff'
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { position: 'bottom' } }
        }
      }));
    }

    if (this.categoryCanvas) {
      this.charts.push(new Chart(this.categoryCanvas.nativeElement, {
        type: 'bar',
        data: {
          labels: this.analytics.byCategory.map((c) => c.label),
          datasets: [
            { label: 'Total', data: this.analytics.byCategory.map((c) => c.count), backgroundColor: '#1d5d9b', borderRadius: 4 },
            { label: 'Overdue', data: this.analytics.byCategory.map((c) => c.overdueCount), backgroundColor: '#dc2626', borderRadius: 4 }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
        }
      }));
    }

    if (this.wardCanvas) {
      this.charts.push(new Chart(this.wardCanvas.nativeElement, {
        type: 'bar',
        data: {
          labels: this.analytics.byWard.map((w) => w.label),
          datasets: [
            { label: 'Total', data: this.analytics.byWard.map((w) => w.count), backgroundColor: '#0d9488', borderRadius: 4 },
            { label: 'Resolved', data: this.analytics.byWard.map((w) => w.resolvedCount), backgroundColor: '#16a34a', borderRadius: 4 }
          ]
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          scales: { x: { beginAtZero: true, ticks: { precision: 0 } } }
        }
      }));
    }
  }

  private destroyCharts(): void {
    this.charts.forEach((c) => c.destroy());
    this.charts = [];
  }
}
