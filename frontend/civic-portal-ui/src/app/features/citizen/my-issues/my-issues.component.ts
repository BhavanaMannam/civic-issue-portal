import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { IssueService } from '../../../core/services/issue.service';
import { IssueSummary } from '../../../core/models/issue.model';
import { SlaBadgeComponent } from '../../../shared/components/sla-badge/sla-badge.component';

@Component({
  selector: 'app-my-issues',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, SlaBadgeComponent],
  template: `
    <section class="page-header">
      <div class="container d-flex flex-wrap justify-content-between align-items-center gap-3">
        <div>
          <h1 class="fw-bold h2 mb-1"><i class="bi bi-journal-text me-2"></i>My Submitted Reports</h1>
          <p class="mb-0 small">Track status updates, verify completed work, and rate municipal resolution quality.</p>
        </div>
        <a routerLink="/report" class="btn btn-warning fw-semibold text-dark">
          <i class="bi bi-plus-circle me-1"></i>New Report
        </a>
      </div>
    </section>

    <div class="container">
      <!-- Quick Summary -->
      <div class="row g-3 mb-4">
        <div class="col-6 col-md-3">
          <div class="kpi-tile">
            <div class="kpi-label">Total Submitted</div>
            <div class="kpi-value">{{ allIssues.length }}</div>
          </div>
        </div>
        <div class="col-6 col-md-3">
          <div class="kpi-tile">
            <div class="kpi-label">Active / Open</div>
            <div class="kpi-value text-primary">{{ activeCount }}</div>
          </div>
        </div>
        <div class="col-6 col-md-3">
          <div class="kpi-tile">
            <div class="kpi-label">Needs Verification</div>
            <div class="kpi-value text-success">{{ resolvedCount }}</div>
          </div>
        </div>
        <div class="col-6 col-md-3">
          <div class="kpi-tile">
            <div class="kpi-label">Closed</div>
            <div class="kpi-value text-teal" style="color:#0f766e;">{{ closedCount }}</div>
          </div>
        </div>
      </div>

      <!-- Filter Pills -->
      <div class="d-flex flex-wrap gap-2 mb-3">
        @for (tab of tabs; track tab.value) {
          <button
            type="button"
            class="btn btn-sm rounded-pill"
            [ngClass]="selectedStatus === tab.value ? 'btn-dark' : 'btn-outline-secondary'"
            (click)="selectStatus(tab.value)">
            {{ tab.label }}
          </button>
        }
      </div>

      @if (loading) {
        <div class="text-center py-5"><div class="spinner-border text-primary"></div></div>
      } @else if (filteredIssues.length === 0) {
        <div class="civic-card empty-state">
          <i class="bi bi-clipboard2-x"></i>
          <h5 class="fw-semibold text-dark">No reports in this view</h5>
          <p class="small mb-3">Spot a civic issue in your neighborhood? Report it in under a minute.</p>
          <a routerLink="/report" class="btn btn-sm btn-civic-primary">Report an Issue</a>
        </div>
      } @else {
        <div class="civic-card overflow-hidden">
          <div class="table-responsive">
            <table class="table table-hover align-middle mb-0">
              <thead class="table-light small text-uppercase text-muted">
                <tr>
                  <th>Ticket</th>
                  <th>Issue</th>
                  <th>Ward / Category</th>
                  <th>Status</th>
                  <th>SLA</th>
                  <th>Reported</th>
                  <th class="text-end">Action</th>
                </tr>
              </thead>
              <tbody>
                @for (issue of filteredIssues; track issue.id) {
                  <tr>
                    <td><span class="badge bg-light text-dark border tabular-nums">{{ issue.ticketCode }}</span></td>
                    <td>
                      <div class="fw-semibold text-dark">{{ issue.title }}</div>
                      <div class="small text-muted">{{ issue.addressLandmark }}</div>
                    </td>
                    <td class="small">
                      <div>{{ issue.wardNumber }}</div>
                      <div class="text-muted">{{ issue.categoryName }}</div>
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
                    <td class="small text-muted tabular-nums">{{ issue.createdAt | date:'MMM d, y' }}</td>
                    <td class="text-end">
                      <a [routerLink]="['/issues', issue.id]" class="btn btn-sm btn-outline-primary">
                        {{ issue.status === 'Resolved' ? 'Verify & Rate' : 'View' }}
                      </a>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }
    </div>
  `
})
export class MyIssuesComponent implements OnInit {
  private readonly issueService = inject(IssueService);

  allIssues: IssueSummary[] = [];
  selectedStatus = '';
  loading = true;

  readonly tabs = [
    { label: 'All', value: '' },
    { label: 'Submitted', value: 'Submitted' },
    { label: 'Assigned', value: 'Assigned' },
    { label: 'In Progress', value: 'InProgress' },
    { label: 'Resolved', value: 'Resolved' },
    { label: 'Closed', value: 'Closed' },
    { label: 'Reopened', value: 'Reopened' }
  ];

  ngOnInit(): void {
    this.issueService.getMyIssues().subscribe({
      next: (list) => {
        this.allIssues = list;
        this.loading = false;
      },
      error: () => {
        this.loading = false;
      }
    });
  }

  get filteredIssues(): IssueSummary[] {
    if (!this.selectedStatus) return this.allIssues;
    return this.allIssues.filter((i) => i.status === this.selectedStatus);
  }

  get activeCount(): number {
    return this.allIssues.filter((i) => ['Submitted', 'Assigned', 'InProgress', 'Reopened'].includes(i.status)).length;
  }

  get resolvedCount(): number {
    return this.allIssues.filter((i) => i.status === 'Resolved').length;
  }

  get closedCount(): number {
    return this.allIssues.filter((i) => i.status === 'Closed').length;
  }

  selectStatus(status: string): void {
    this.selectedStatus = status;
  }
}
