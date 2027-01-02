import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { IssueService } from '../../../core/services/issue.service';
import { NotificationService } from '../../../core/services/notification.service';
import { IssueSummary } from '../../../core/models/issue.model';
import { NotificationItem } from '../../../core/models/master-data.model';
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
          <p class="mb-0 small">Track status updates, verify completed work, rate resolution quality, and read your alerts.</p>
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
            <div class="kpi-label">Unread Alerts</div>
            <div class="kpi-value text-warning">{{ notifications.unreadCount() }}</div>
          </div>
        </div>
      </div>

      <div class="row g-4">
        <!-- Submitted Reports Table -->
        <div class="col-lg-8">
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
                      <th>Status</th>
                      <th>SLA</th>
                      <th class="text-end">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (issue of filteredIssues; track issue.id) {
                      <tr>
                        <td><span class="badge bg-light text-dark border tabular-nums">{{ issue.ticketCode }}</span></td>
                        <td>
                          <div class="fw-semibold text-dark">{{ issue.title }}</div>
                          <div class="small text-muted">{{ issue.wardNumber }} &bull; {{ issue.categoryName }}</div>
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
                        <td class="text-end">
                          <a [routerLink]="['/issues', issue.id]" class="btn btn-sm btn-outline-primary">
                            {{ issue.status === 'Resolved' ? 'Verify / Rate' : 'View' }}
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

        <!-- Inline Notification Feed -->
        <div class="col-lg-4">
          <div class="civic-card overflow-hidden">
            <div class="d-flex justify-content-between align-items-center px-3 py-2 border-bottom bg-light">
              <h6 class="fw-bold mb-0 small text-uppercase text-muted">
                <i class="bi bi-bell-fill text-primary me-1"></i>Notification Feed
              </h6>
              @if (notifications.unreadCount() > 0) {
                <button type="button" class="btn btn-link btn-sm p-0 text-decoration-none small" (click)="markAllRead()">
                  Mark all read
                </button>
              }
            </div>
            <div style="max-height: 440px; overflow-y: auto;">
              @for (n of notifications.items(); track n.id) {
                <div class="p-3 border-bottom" [class.bg-primary-subtle]="!n.isRead">
                  <div class="d-flex justify-content-between gap-2 mb-1">
                    <span class="fw-semibold small text-dark">{{ n.title }}</span>
                    <span class="text-muted tabular-nums" style="font-size:0.7rem;">{{ n.createdAt | date:'MMM d' }}</span>
                  </div>
                  <p class="small text-muted mb-2">{{ n.message }}</p>
                  <div class="d-flex justify-content-between align-items-center">
                    @if (n.issueId) {
                      <a [routerLink]="['/issues', n.issueId]" class="small fw-semibold text-decoration-none">Open ticket &rarr;</a>
                    } @else {
                      <span></span>
                    }
                    @if (!n.isRead) {
                      <button type="button" class="btn btn-link btn-sm p-0 small text-secondary" (click)="markRead(n)">Mark read</button>
                    }
                  </div>
                </div>
              } @empty {
                <div class="p-4 text-center small text-muted">No notifications yet.</div>
              }
            </div>
          </div>
        </div>
      </div>
    </div>
  `
})
export class MyIssuesComponent implements OnInit {
  private readonly issueService = inject(IssueService);
  readonly notifications = inject(NotificationService);

  allIssues: IssueSummary[] = [];
  selectedStatus = '';
  loading = true;

  readonly tabs = [
    { label: 'All', value: '' },
    { label: 'Submitted', value: 'Submitted' },
    { label: 'Triaged', value: 'Triaged' },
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
    this.notifications.loadNotifications().subscribe({ error: () => {} });
  }

  get filteredIssues(): IssueSummary[] {
    if (!this.selectedStatus) return this.allIssues;
    return this.allIssues.filter((i) => i.status === this.selectedStatus);
  }

  get activeCount(): number {
    return this.allIssues.filter((i) => ['Submitted', 'Triaged', 'Assigned', 'InProgress', 'Reopened'].includes(i.status)).length;
  }

  get resolvedCount(): number {
    return this.allIssues.filter((i) => i.status === 'Resolved').length;
  }

  selectStatus(status: string): void {
    this.selectedStatus = status;
  }

  markRead(n: NotificationItem): void {
    this.notifications.markAsRead(n.id).subscribe({ error: () => {} });
  }

  markAllRead(): void {
    this.notifications.markAllAsRead().subscribe({ error: () => {} });
  }
}
