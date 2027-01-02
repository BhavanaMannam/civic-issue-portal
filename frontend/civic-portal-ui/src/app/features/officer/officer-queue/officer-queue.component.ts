import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { IssueService } from '../../../core/services/issue.service';
import { AuthService } from '../../../core/services/auth.service';
import { IssueSummary } from '../../../core/models/issue.model';
import { OfficerSummary } from '../../../core/models/auth.model';
import { SlaBadgeComponent } from '../../../shared/components/sla-badge/sla-badge.component';

@Component({
  selector: 'app-officer-queue',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, SlaBadgeComponent],
  template: `
    <section class="page-header">
      <div class="container">
        <h1 class="fw-bold h2 mb-1"><i class="bi bi-kanban me-2"></i>Field Officer &amp; Dispatch Queue</h1>
        <p class="mb-0 small">Prioritized by SLA urgency. Update progress, upload resolution proof, and assign incoming tickets.</p>
      </div>
    </section>

    <div class="container">
      <!-- Filter Bar -->
      <div class="civic-card p-3 mb-4 d-flex flex-wrap justify-content-between align-items-center gap-3">
        <div class="d-flex flex-wrap align-items-center gap-3">
          <select class="form-select form-select-sm" style="width:auto;" [(ngModel)]="statusFilter" (change)="loadQueue()">
            <option value="">Active &amp; Recent</option>
            <option value="Submitted">Submitted</option>
            <option value="Triaged">Triaged</option>
            <option value="Assigned">Assigned</option>
            <option value="InProgress">In Progress</option>
            <option value="Reopened">Reopened</option>
            <option value="Resolved">Resolved</option>
            <option value="Closed">Closed</option>
          </select>

          <div class="form-check form-switch mb-0">
            <input class="form-check-input" type="checkbox" id="overdueQueue" [(ngModel)]="overdueOnly" (change)="loadQueue()" />
            <label class="form-check-label small text-danger fw-semibold" for="overdueQueue">Overdue Only</label>
          </div>

          @if (auth.isOfficer()) {
            <div class="form-check form-switch mb-0">
              <input class="form-check-input" type="checkbox" id="mineOnly" [(ngModel)]="assignedToMeOnly" (change)="loadQueue()" />
              <label class="form-check-label small fw-medium" for="mineOnly">Assigned to Me Only</label>
            </div>
          }
        </div>

        <button type="button" class="btn btn-sm btn-outline-secondary" (click)="loadQueue()">
          <i class="bi bi-arrow-clockwise me-1"></i>Refresh Queue
        </button>
      </div>

      @if (feedbackMsg) {
        <div class="alert alert-success py-2 small d-flex justify-content-between align-items-center">
          <span><i class="bi bi-check-circle-fill me-1"></i>{{ feedbackMsg }}</span>
          <button type="button" class="btn-close btn-sm" (click)="feedbackMsg = ''"></button>
        </div>
      }
      @if (errorMsg) {
        <div class="alert alert-danger py-2 small d-flex justify-content-between align-items-center">
          <span><i class="bi bi-exclamation-circle-fill me-1"></i>{{ errorMsg }}</span>
          <button type="button" class="btn-close btn-sm" (click)="errorMsg = ''"></button>
        </div>
      }

      @if (loading) {
        <div class="text-center py-5"><div class="spinner-border text-primary"></div></div>
      } @else if (queue.length === 0) {
        <div class="civic-card empty-state">
          <i class="bi bi-check2-all text-success"></i>
          <h5 class="fw-semibold text-dark">Queue is clear</h5>
          <p class="small mb-0">No issues match the current filter criteria.</p>
        </div>
      } @else {
        <div class="civic-card overflow-hidden">
          <div class="table-responsive">
            <table class="table table-hover align-middle mb-0">
              <thead class="table-light small text-uppercase text-muted">
                <tr>
                  <th>Ticket</th>
                  <th>Issue &amp; Location</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>SLA</th>
                  <th>Officer</th>
                  <th class="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                @for (item of queue; track item.id) {
                  <tr [class.table-danger]="item.isOverdue && item.status !== 'Resolved' && item.status !== 'Closed'">
                    <td>
                      <a [routerLink]="['/issues', item.id]" class="fw-bold text-decoration-none tabular-nums">
                        {{ item.ticketCode }}
                      </a>
                      <div class="small text-muted">{{ item.categoryName }}</div>
                    </td>
                    <td style="min-width:220px;">
                      <div class="fw-semibold text-dark">{{ item.title }}</div>
                      <div class="small text-muted"><i class="bi bi-geo-alt me-1"></i>{{ item.wardNumber }} &bull; {{ item.addressLandmark }}</div>
                    </td>
                    <td>
                      <span class="priority-pill" [ngClass]="'priority-' + item.priority.toLowerCase()">{{ item.priority }}</span>
                    </td>
                    <td>
                      <span class="status-pill" [ngClass]="'status-' + item.status.toLowerCase()">{{ item.status }}</span>
                    </td>
                    <td>
                      <app-sla-badge
                        [slaStatus]="item.slaStatus"
                        [remainingHours]="item.slaRemainingHours"
                        [dueAt]="item.slaDueAt" />
                    </td>
                    <td class="small">
                      {{ item.assignedOfficerName || 'Unassigned' }}
                    </td>
                    <td class="text-end text-nowrap">
                      <div class="d-inline-flex gap-1">
                        @if (auth.isAdmin() && item.status !== 'Closed' && item.status !== 'Rejected') {
                          <button type="button" class="btn btn-sm btn-outline-secondary" (click)="openAssignModal(item)">
                            <i class="bi bi-person-plus"></i> Assign
                          </button>
                        }
                        @if (canUpdate(item)) {
                          <button type="button" class="btn btn-sm btn-civic-primary" (click)="openStatusModal(item)">
                            Update
                          </button>
                        }
                        <a [routerLink]="['/issues', item.id]" class="btn btn-sm btn-outline-dark" title="Open details">
                          <i class="bi bi-arrow-up-right"></i>
                        </a>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }
    </div>

    <!-- Status Update Modal -->
    @if (activeStatusIssue) {
      <div class="modal d-block bg-dark bg-opacity-50" tabindex="-1">
        <div class="modal-dialog modal-dialog-centered">
          <div class="modal-content">
            <div class="modal-header">
              <h6 class="modal-title fw-bold">Update {{ activeStatusIssue.ticketCode }}</h6>
              <button type="button" class="btn-close" (click)="activeStatusIssue = null"></button>
            </div>
            <div class="modal-body">
              <p class="small text-muted mb-3">{{ activeStatusIssue.title }}</p>
              <div class="mb-3">
                <label class="form-label small fw-semibold">Next Status</label>
                <select class="form-select" [(ngModel)]="nextStatus">
                  <option value="InProgress">InProgress</option>
                  <option value="Resolved">Resolved</option>
                  @if (auth.isAdmin()) {
                    <option value="Triaged">Triaged</option>
                    <option value="Assigned">Assigned</option>
                    <option value="Closed">Closed</option>
                    <option value="Reopened">Reopened</option>
                    <option value="Rejected">Rejected</option>
                  }
                </select>
              </div>
              <div class="mb-3">
                <label class="form-label small fw-semibold">
                  Work / Resolution Notes
                  @if (nextStatus === 'Resolved') {
                    <span class="text-danger">*</span>
                  }
                </label>
                <textarea class="form-control" rows="3" [(ngModel)]="statusNotes" placeholder="Describe work completed or field observations (required for Resolved)..."></textarea>
              </div>
              @if (nextStatus === 'Resolved') {
                <div class="mb-2">
                  <label class="form-label small fw-semibold">After-Fix Resolution Proof Photo (Recommended)</label>
                  <input type="file" class="form-control form-control-sm" accept=".jpg,.jpeg,.png,.webp" (change)="onResolutionFile($event)" />
                </div>
              }
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-sm btn-outline-secondary" (click)="activeStatusIssue = null">Cancel</button>
              <button
                type="button"
                class="btn btn-sm btn-success"
                [disabled]="saving || (nextStatus === 'Resolved' && !statusNotes.trim())"
                (click)="submitStatus()">
                {{ saving ? 'Saving...' : 'Save Status Update' }}
              </button>
            </div>
          </div>
        </div>
      </div>
    }

    <!-- Assign Officer Modal -->
    @if (activeAssignIssue) {
      <div class="modal d-block bg-dark bg-opacity-50" tabindex="-1">
        <div class="modal-dialog modal-dialog-centered">
          <div class="modal-content">
            <div class="modal-header">
              <h6 class="modal-title fw-bold">Assign Officer &mdash; {{ activeAssignIssue.ticketCode }}</h6>
              <button type="button" class="btn-close" (click)="activeAssignIssue = null"></button>
            </div>
            <div class="modal-body">
              <p class="small text-muted mb-3">{{ activeAssignIssue.title }}</p>
              <div class="mb-3">
                <label class="form-label small fw-semibold">Field Officer</label>
                <select class="form-select" [(ngModel)]="assignOfficerId">
                  <option [ngValue]="null">Choose officer...</option>
                  @for (o of officers; track o.id) {
                    <option [ngValue]="o.id">{{ o.fullName }} ({{ o.department }} &bull; {{ o.activeAssignedCount }} active)</option>
                  }
                </select>
              </div>
              <div class="mb-3">
                <label class="form-label small fw-semibold">Priority</label>
                <select class="form-select" [(ngModel)]="assignPriority">
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                  <option value="Critical">Critical</option>
                </select>
              </div>
              <div class="mb-2">
                <label class="form-label small fw-semibold">Instructions</label>
                <input type="text" class="form-control" [(ngModel)]="assignNotes" placeholder="Optional dispatch note" />
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-sm btn-outline-secondary" (click)="activeAssignIssue = null">Cancel</button>
              <button type="button" class="btn btn-sm btn-civic-primary" [disabled]="!assignOfficerId || saving" (click)="submitAssignment()">
                {{ saving ? 'Assigning...' : 'Assign Officer' }}
              </button>
            </div>
          </div>
        </div>
      </div>
    }
  `
})
export class OfficerQueueComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly issueService = inject(IssueService);

  queue: IssueSummary[] = [];
  officers: OfficerSummary[] = [];
  statusFilter = '';
  overdueOnly = false;
  assignedToMeOnly = true;
  loading = true;
  saving = false;
  feedbackMsg = '';
  errorMsg = '';

  activeStatusIssue: IssueSummary | null = null;
  nextStatus = 'InProgress';
  statusNotes = '';
  resolutionFile: File | null = null;

  activeAssignIssue: IssueSummary | null = null;
  assignOfficerId: number | null = null;
  assignPriority = 'Medium';
  assignNotes = '';

  ngOnInit(): void {
    this.assignedToMeOnly = this.auth.isOfficer();
    this.loadQueue();
    if (this.auth.isAdmin()) {
      this.auth.getOfficers().subscribe({ next: (list) => (this.officers = list), error: () => {} });
    }
  }

  loadQueue(): void {
    this.loading = true;
    this.issueService.getOfficerQueue(this.statusFilter || undefined, this.assignedToMeOnly, this.overdueOnly).subscribe({
      next: (list) => {
        this.queue = list;
        this.loading = false;
      },
      error: (err) => {
        this.errorMsg = err.error?.error ?? 'Failed to load queue.';
        this.loading = false;
      }
    });
  }

  canUpdate(item: IssueSummary): boolean {
    if (this.auth.isAdmin()) return true;
    return (
      item.assignedOfficerId === this.auth.currentUser()?.id &&
      ['Assigned', 'InProgress', 'Reopened'].includes(item.status)
    );
  }

  openStatusModal(item: IssueSummary): void {
    this.activeStatusIssue = item;
    this.nextStatus = item.status === 'InProgress' ? 'Resolved' : 'InProgress';
    this.statusNotes = '';
    this.resolutionFile = null;
  }

  openAssignModal(item: IssueSummary): void {
    this.activeAssignIssue = item;
    this.assignOfficerId = item.assignedOfficerId ?? null;
    this.assignPriority = item.priority;
    this.assignNotes = '';
  }

  onResolutionFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.resolutionFile = input.files?.[0] ?? null;
  }

  submitStatus(): void {
    if (!this.activeStatusIssue) return;
    this.saving = true;
    const form = new FormData();
    form.append('newStatus', this.nextStatus);
    if (this.statusNotes.trim()) form.append('notes', this.statusNotes.trim());
    if (this.resolutionFile) form.append('resolutionPhoto', this.resolutionFile);

    const code = this.activeStatusIssue.ticketCode;
    this.issueService.updateOfficerStatus(this.activeStatusIssue.id, form).subscribe({
      next: () => {
        this.feedbackMsg = `${code} updated to ${this.nextStatus}.`;
        this.activeStatusIssue = null;
        this.saving = false;
        this.loadQueue();
      },
      error: (err) => {
        this.errorMsg = err.error?.error ?? 'Failed to update status.';
        this.saving = false;
      }
    });
  }

  submitAssignment(): void {
    if (!this.activeAssignIssue || !this.assignOfficerId) return;
    this.saving = true;
    const code = this.activeAssignIssue.ticketCode;
    this.issueService.assignOfficer(this.activeAssignIssue.id, this.assignOfficerId, this.assignPriority, this.assignNotes).subscribe({
      next: () => {
        this.feedbackMsg = `Officer assigned to ${code}.`;
        this.activeAssignIssue = null;
        this.saving = false;
        this.loadQueue();
      },
      error: (err) => {
        this.errorMsg = err.error?.error ?? 'Failed to assign officer.';
        this.saving = false;
      }
    });
  }
}
