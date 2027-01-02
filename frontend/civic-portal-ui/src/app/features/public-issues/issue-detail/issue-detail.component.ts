import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { IssueService } from '../../../core/services/issue.service';
import { AuthService } from '../../../core/services/auth.service';
import { IssueDetail, VoteToggleResponse } from '../../../core/models/issue.model';
import { OfficerSummary } from '../../../core/models/auth.model';
import { SlaBadgeComponent } from '../../../shared/components/sla-badge/sla-badge.component';
import { UpvoteButtonComponent } from '../../../shared/components/upvote-button/upvote-button.component';
import { StatusTimelineComponent } from '../../../shared/components/status-timeline/status-timeline.component';
import { PhotoCompareComponent } from '../../../shared/components/photo-compare/photo-compare.component';
import { MapPickerComponent } from '../../../shared/components/map-picker/map-picker.component';

@Component({
  selector: 'app-issue-detail',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    SlaBadgeComponent,
    UpvoteButtonComponent,
    StatusTimelineComponent,
    PhotoCompareComponent,
    MapPickerComponent
  ],
  template: `
    <div class="container py-4">
      <div class="mb-3">
        <a routerLink="/" class="text-decoration-none small fw-medium text-muted">
          <i class="bi bi-arrow-left me-1"></i>Back to Public Issues
        </a>
      </div>

      @if (loading) {
        <div class="text-center py-5">
          <div class="spinner-border text-primary"></div>
        </div>
      } @else if (error || !detail) {
        <div class="alert alert-danger">{{ error || 'Issue could not be loaded.' }}</div>
      } @else {
        @let issue = detail.issue;
        <div class="row g-4">
          <!-- Main Column -->
          <div class="col-lg-8">
            <div class="civic-card p-4 mb-4">
              <div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
                <div class="d-flex flex-wrap align-items-center gap-2">
                  <span class="badge bg-dark tabular-nums">{{ issue.ticketCode }}</span>
                  <span class="status-pill" [ngClass]="'status-' + issue.status.toLowerCase()">{{ issue.status }}</span>
                  <span class="priority-pill" [ngClass]="'priority-' + issue.priority.toLowerCase()">{{ issue.priority }}</span>
                  <app-sla-badge
                    [slaStatus]="issue.slaStatus"
                    [remainingHours]="issue.slaRemainingHours"
                    [dueAt]="issue.slaDueAt" />
                </div>
                <app-upvote-button
                  [issueId]="issue.id"
                  [count]="issue.upvoteCount"
                  [hasUpvoted]="issue.hasUpvoted"
                  [showLabel]="true"
                  (voted)="onVoted($event)" />
              </div>

              <h2 class="fw-bold text-dark mb-2">{{ issue.title }}</h2>
              <p class="text-secondary mb-3">{{ issue.description }}</p>

              <div class="d-flex flex-wrap gap-3 small text-muted pt-3 border-top">
                <span><i class="bi me-1" [ngClass]="issue.categoryIcon"></i><strong>{{ issue.categoryName }}</strong> ({{ issue.departmentName }})</span>
                <span><i class="bi bi-geo-alt me-1"></i>{{ issue.wardNumber }} &mdash; {{ issue.addressLandmark }}</span>
                <span><i class="bi bi-person me-1"></i>Reported by {{ issue.reporterName }}</span>
                <span class="tabular-nums"><i class="bi bi-calendar3 me-1"></i>{{ issue.createdAt | date:'medium' }}</span>
              </div>
            </div>

            <!-- Photos -->
            <div class="civic-card p-4 mb-4">
              <h5 class="fw-bold mb-3"><i class="bi bi-images me-2 text-primary"></i>Evidence &amp; Resolution Photos</h5>
              <app-photo-compare
                [evidenceUrl]="issue.evidencePhotoUrl"
                [resolutionUrl]="issue.resolutionPhotoUrl" />
              @if (detail.resolutionNotes) {
                <div class="alert alert-success mt-3 mb-0 small">
                  <strong><i class="bi bi-check-circle-fill me-1"></i>Resolution Notes:</strong> {{ detail.resolutionNotes }}
                </div>
              }
            </div>

            <!-- Timeline -->
            <div class="civic-card p-4 mb-4">
              <h5 class="fw-bold mb-3"><i class="bi bi-clock-history me-2 text-primary"></i>Status Audit Timeline</h5>
              <app-status-timeline [history]="detail.statusHistory" />
            </div>

            <!-- Comments -->
            <div class="civic-card p-4">
              <h5 class="fw-bold mb-3"><i class="bi bi-chat-dots me-2 text-primary"></i>Updates &amp; Comments ({{ detail.comments.length }})</h5>

              <div class="d-flex flex-column gap-3 mb-4">
                @for (c of detail.comments; track c.id) {
                  <div class="p-3 rounded-3 border" [ngClass]="c.isInternalNote ? 'bg-warning-subtle border-warning' : 'bg-light'">
                    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-1">
                      <div class="d-flex align-items-center gap-2">
                        <span class="fw-semibold small text-dark">{{ c.authorName }}</span>
                        <span class="badge bg-white text-secondary border" style="font-size:0.68rem;">{{ c.authorRole }}</span>
                        @if (c.authorRole === 'Admin' || c.authorRole === 'FieldOfficer') {
                          <span class="badge bg-primary-subtle text-primary" style="font-size:0.68rem;">
                            <i class="bi bi-patch-check-fill me-1"></i>Official
                          </span>
                        }
                        @if (c.isInternalNote) {
                          <span class="badge bg-warning text-dark" style="font-size:0.68rem;">
                            <i class="bi bi-lock-fill me-1"></i>Internal Staff Note
                          </span>
                        }
                      </div>
                      <span class="small text-muted tabular-nums">{{ c.createdAt | date:'short' }}</span>
                    </div>
                    <p class="mb-0 small text-dark">{{ c.content }}</p>
                  </div>
                } @empty {
                  <p class="text-muted small mb-0">No comments yet. Share an update or ask a question below.</p>
                }
              </div>

              @if (auth.isAuthenticated()) {
                <form (ngSubmit)="submitComment()">
                  <textarea
                    class="form-control form-control-sm mb-2"
                    rows="3"
                    [(ngModel)]="commentText"
                    name="commentText"
                    required
                    placeholder="Write a public update or comment..."></textarea>
                  <div class="d-flex flex-wrap justify-content-between align-items-center gap-2">
                    <div>
                      @if (auth.isStaff()) {
                        <div class="form-check form-check-inline mb-0">
                          <input class="form-check-input" type="checkbox" id="internalNote" [(ngModel)]="isInternalNote" name="internalNote" />
                          <label class="form-check-label small fw-medium text-warning-emphasis" for="internalNote">
                            <i class="bi bi-lock me-1"></i>Internal note (staff only)
                          </label>
                        </div>
                      }
                    </div>
                    <button type="submit" class="btn btn-sm btn-civic-primary" [disabled]="submittingComment || !commentText.trim()">
                      <i class="bi bi-send me-1"></i>Post Comment
                    </button>
                  </div>
                </form>
              } @else {
                <div class="alert alert-light border small mb-0">
                  <a routerLink="/auth/login" class="fw-semibold">Sign in</a> to join the discussion or upvote this issue.
                </div>
              }
            </div>
          </div>

          <!-- Side Column -->
          <div class="col-lg-4">
            <!-- Assignment & Meta -->
            <div class="civic-card p-3 mb-4">
              <h6 class="fw-bold mb-3"><i class="bi bi-info-circle me-1 text-primary"></i>Tracking Details</h6>
              <dl class="row small mb-0">
                <dt class="col-5 text-muted">Ward</dt>
                <dd class="col-7">{{ issue.wardNumber }} &mdash; {{ issue.wardName }}</dd>
                <dt class="col-5 text-muted">Department</dt>
                <dd class="col-7">{{ issue.departmentName }}</dd>
                <dt class="col-5 text-muted">Assigned Officer</dt>
                <dd class="col-7">{{ issue.assignedOfficerName || 'Unassigned' }}</dd>
                <dt class="col-5 text-muted">SLA Deadline</dt>
                <dd class="col-7 tabular-nums">{{ issue.slaDueAt | date:'medium' }}</dd>
                @if (issue.resolvedAt) {
                  <dt class="col-5 text-muted">Resolved At</dt>
                  <dd class="col-7 tabular-nums text-success fw-medium">{{ issue.resolvedAt | date:'medium' }}</dd>
                }
              </dl>
            </div>

            <!-- Action Messages -->
            @if (actionMessage) {
              <div class="alert alert-success py-2 small">{{ actionMessage }}</div>
            }
            @if (actionError) {
              <div class="alert alert-danger py-2 small">{{ actionError }}</div>
            }

            <!-- Admin Assignment -->
            @if (auth.isAdmin() && officers.length > 0 && issue.status !== 'Closed' && issue.status !== 'Rejected') {
              <div class="civic-card p-3 mb-4">
                <h6 class="fw-bold mb-3"><i class="bi bi-person-gear me-1 text-primary"></i>Assign Field Officer</h6>
                <select class="form-select form-select-sm mb-2" [(ngModel)]="assignOfficerId">
                  <option [ngValue]="null">Select officer...</option>
                  @for (o of officers; track o.id) {
                    <option [ngValue]="o.id">{{ o.fullName }} ({{ o.department }} &bull; {{ o.activeAssignedCount }} active)</option>
                  }
                </select>
                <select class="form-select form-select-sm mb-2" [(ngModel)]="assignPriority">
                  <option value="Low">Priority: Low</option>
                  <option value="Medium">Priority: Medium</option>
                  <option value="High">Priority: High</option>
                  <option value="Critical">Priority: Critical</option>
                </select>
                <input type="text" class="form-control form-control-sm mb-2" [(ngModel)]="assignNotes" placeholder="Assignment instructions (optional)" />
                <button type="button" class="btn btn-sm btn-civic-primary w-100" [disabled]="!assignOfficerId || actionLoading" (click)="assignOfficer()">
                  Assign / Update Officer
                </button>
              </div>
            }

            <!-- Workflow Status Update (Staff) -->
            @if (auth.isStaff() && detail.allowedNextStatuses.length > 0) {
              <div class="civic-card p-3 mb-4">
                <h6 class="fw-bold mb-3"><i class="bi bi-arrow-repeat me-1 text-primary"></i>Update Status</h6>
                <select class="form-select form-select-sm mb-2" [(ngModel)]="selectedNextStatus">
                  @for (st of detail.allowedNextStatuses; track st) {
                    <option [value]="st">{{ st }}</option>
                  }
                </select>
                <textarea class="form-control form-control-sm mb-2" rows="2" [(ngModel)]="statusNotes" [placeholder]="selectedNextStatus === 'Resolved' ? 'Required closing note describing the fix...' : 'Add status update note...'"></textarea>
                @if (selectedNextStatus === 'Resolved') {
                  <label class="form-label small text-muted mb-1">After-Fix Proof Photo (Recommended)</label>
                  <input type="file" class="form-control form-control-sm mb-2" accept=".jpg,.jpeg,.png,.webp" (change)="onResolutionFile($event)" />
                }
                <button type="button" class="btn btn-sm btn-success w-100" [disabled]="actionLoading || (selectedNextStatus === 'Resolved' && !statusNotes.trim())" (click)="updateStatus()">
                  Apply Status: {{ selectedNextStatus }}
                </button>
              </div>
            }

            <!-- Admin Mark as Duplicate -->
            @if (auth.isAdmin() && issue.parentIssueId === null && issue.status !== 'Closed' && issue.status !== 'Duplicate') {
              <div class="civic-card p-3 mb-4">
                <h6 class="fw-bold mb-2"><i class="bi bi-layers me-1 text-secondary"></i>Mark as Duplicate</h6>
                <input type="number" class="form-control form-control-sm mb-2" [(ngModel)]="duplicateParentId" placeholder="Master issue ID (e.g. 1)" />
                <input type="text" class="form-control form-control-sm mb-2" [(ngModel)]="duplicateNotes" placeholder="Reason (optional)" />
                <button type="button" class="btn btn-sm btn-outline-secondary w-100" [disabled]="!duplicateParentId || actionLoading" (click)="markAsDuplicate()">
                  Link to Master Issue
                </button>
              </div>
            }

            <!-- Citizen Feedback Rating (Auto-closes Resolved issue) -->
            @if (detail.feedback) {
              <div class="civic-card p-3 mb-4">
                <h6 class="fw-bold mb-2"><i class="bi bi-star-fill text-warning me-1"></i>Citizen Resolution Rating</h6>
                <div class="mb-1">
                  @for (s of [1,2,3,4,5]; track s) {
                    <i class="bi me-1" [ngClass]="s <= detail.feedback.stars ? 'bi-star-fill text-warning' : 'bi-star text-muted'"></i>
                  }
                  <span class="small fw-semibold ms-1">{{ detail.feedback.stars }}/5</span>
                </div>
                @if (detail.feedback.feedbackText) {
                  <p class="small text-muted mb-1">"{{ detail.feedback.feedbackText }}"</p>
                }
                <div class="small text-muted">&mdash; {{ detail.feedback.citizenName }}</div>
              </div>
            } @else if (canSubmitFeedback) {
              <div class="civic-card p-3 mb-4 border-success">
                <h6 class="fw-bold mb-2"><i class="bi bi-star me-1 text-warning"></i>Confirm &amp; Rate Resolution</h6>
                <p class="small text-muted mb-2">Submit a 1–5 star rating to confirm this fix and close the ticket.</p>
                <div class="d-flex gap-1 mb-2">
                  @for (s of [1,2,3,4,5]; track s) {
                    <button type="button" class="btn btn-sm" [ngClass]="s <= ratingStars ? 'btn-warning' : 'btn-outline-secondary'" (click)="ratingStars = s">
                      <i class="bi bi-star-fill"></i>
                    </button>
                  }
                </div>
                <textarea class="form-control form-control-sm mb-2" rows="2" [(ngModel)]="feedbackText" placeholder="Optional feedback comment..."></textarea>
                <button type="button" class="btn btn-sm btn-success w-100" [disabled]="actionLoading" (click)="submitFeedback()">
                  Submit Rating &amp; Close Issue
                </button>
              </div>
            }

            <!-- Citizen 7-Day Reopen Option -->
            @if (canReopenAsCitizen) {
              <div class="civic-card p-3 mb-4 border-danger">
                <h6 class="fw-bold mb-1 text-danger"><i class="bi bi-arrow-counterclockwise me-1"></i>Still Unresolved?</h6>
                <p class="small text-muted mb-2">
                  @if (reopenDaysRemaining > 0) {
                    You can reopen this resolved issue within <strong>{{ reopenDaysRemaining }} day(s)</strong>.
                  } @else {
                    The 7-day reopen window has expired.
                  }
                </p>
                @if (reopenDaysRemaining > 0) {
                  <textarea class="form-control form-control-sm mb-2" rows="2" [(ngModel)]="reopenReason" placeholder="Explain why this issue needs to be reopened (min 5 chars)..."></textarea>
                  <button type="button" class="btn btn-sm btn-outline-danger w-100" [disabled]="actionLoading || reopenReason.trim().length < 5" (click)="reopenIssue()">
                    Reopen Issue
                  </button>
                }
              </div>
            }

            <!-- Location Map -->
            @if (issue.latitude != null && issue.longitude != null) {
              <div class="civic-card p-3 mb-4">
                <h6 class="fw-bold mb-2"><i class="bi bi-geo-alt-fill text-danger me-1"></i>Reported Location</h6>
                <app-map-picker
                  [interactive]="false"
                  [latitude]="issue.latitude"
                  [longitude]="issue.longitude"
                  height="240px"
                  [zoom]="15" />
                <div class="small text-muted mt-2 tabular-nums">
                  {{ issue.latitude | number:'1.5-5' }}, {{ issue.longitude | number:'1.5-5' }}
                </div>
              </div>
            }

            <!-- Linked Duplicates -->
            @if (detail.duplicates.length > 0) {
              <div class="civic-card p-3">
                <h6 class="fw-bold mb-2"><i class="bi bi-layers me-1 text-secondary"></i>Linked Duplicate Reports</h6>
                <ul class="list-unstyled small mb-0">
                  @for (d of detail.duplicates; track d.id) {
                    <li class="py-1 border-bottom">
                      <a [routerLink]="['/issues', d.id]" class="text-decoration-none fw-semibold">{{ d.ticketCode }}</a>
                      <div class="text-muted">{{ d.title }}</div>
                    </li>
                  }
                </ul>
              </div>
            }
          </div>
        </div>
      }
    </div>
  `
})
export class IssueDetailComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly issueService = inject(IssueService);

  detail: IssueDetail | null = null;
  officers: OfficerSummary[] = [];
  loading = true;
  error = '';

  commentText = '';
  isInternalNote = false;
  submittingComment = false;

  assignOfficerId: number | null = null;
  assignPriority = 'Medium';
  assignNotes = '';

  selectedNextStatus = '';
  statusNotes = '';
  resolutionFile: File | null = null;

  ratingStars = 5;
  feedbackText = '';

  reopenReason = '';
  duplicateParentId: number | null = null;
  duplicateNotes = '';

  actionLoading = false;
  actionMessage = '';
  actionError = '';

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const id = Number(params.get('id'));
      if (id) {
        this.loadDetail(id);
      }
    });

    if (this.auth.isAdmin()) {
      this.auth.getOfficers().subscribe({ next: (list) => (this.officers = list), error: () => {} });
    }
  }

  get canSubmitFeedback(): boolean {
    if (!this.detail || !this.auth.currentUser()) return false;
    const i = this.detail.issue;
    return (
      i.reporterId === this.auth.currentUser()!.id &&
      (i.status === 'Resolved' || i.status === 'Closed') &&
      !this.detail.feedback
    );
  }

  get canReopenAsCitizen(): boolean {
    if (!this.detail || !this.auth.currentUser()) return false;
    const i = this.detail.issue;
    return i.reporterId === this.auth.currentUser()!.id && i.status === 'Resolved';
  }

  get reopenDaysRemaining(): number {
    const resolvedAt = this.detail?.issue.resolvedAt;
    if (!resolvedAt) return 7;
    const elapsedDays = (Date.now() - new Date(resolvedAt).getTime()) / (1000 * 60 * 60 * 24);
    return Math.max(0, Math.ceil(7 - elapsedDays));
  }

  loadDetail(id: number): void {
    this.loading = true;
    this.error = '';
    this.issueService.getIssueById(id).subscribe({
      next: (data) => {
        this.detail = data;
        this.assignOfficerId = data.issue.assignedOfficerId ?? null;
        this.assignPriority = data.issue.priority;
        this.selectedNextStatus = data.allowedNextStatuses[0] ?? '';
        this.loading = false;
      },
      error: (err) => {
        this.error = err.error?.error ?? 'Issue not found.';
        this.loading = false;
      }
    });
  }

  onVoted(res: VoteToggleResponse): void {
    if (!this.detail) return;
    this.detail = {
      ...this.detail,
      issue: { ...this.detail.issue, upvoteCount: res.upvoteCount, hasUpvoted: res.hasUpvoted }
    };
  }

  submitComment(): void {
    if (!this.detail || !this.commentText.trim()) return;
    this.submittingComment = true;
    this.issueService.addComment(this.detail.issue.id, this.commentText.trim(), this.isInternalNote).subscribe({
      next: (comment) => {
        this.detail = { ...this.detail!, comments: [...this.detail!.comments, comment] };
        this.commentText = '';
        this.isInternalNote = false;
        this.submittingComment = false;
      },
      error: (err) => {
        this.actionError = err.error?.error ?? 'Failed to post comment.';
        this.submittingComment = false;
      }
    });
  }

  assignOfficer(): void {
    if (!this.detail || !this.assignOfficerId) return;
    this.clearAlerts();
    this.actionLoading = true;
    this.issueService.assignOfficer(this.detail.issue.id, this.assignOfficerId, this.assignPriority, this.assignNotes).subscribe({
      next: () => {
        this.actionMessage = 'Officer assigned successfully.';
        this.assignNotes = '';
        this.actionLoading = false;
        this.loadDetail(this.detail!.issue.id);
      },
      error: (err) => {
        this.actionError = err.error?.error ?? 'Assignment failed.';
        this.actionLoading = false;
      }
    });
  }

  onResolutionFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.resolutionFile = input.files?.[0] ?? null;
  }

  updateStatus(): void {
    if (!this.detail || !this.selectedNextStatus) return;
    this.clearAlerts();
    this.actionLoading = true;

    const id = this.detail.issue.id;
    if (this.auth.isStaff()) {
      const form = new FormData();
      form.append('newStatus', this.selectedNextStatus);
      if (this.statusNotes.trim()) form.append('notes', this.statusNotes.trim());
      if (this.resolutionFile) form.append('resolutionPhoto', this.resolutionFile);

      this.issueService.updateOfficerStatus(id, form).subscribe({
        next: () => {
          this.actionMessage = `Status updated to ${this.selectedNextStatus}.`;
          this.statusNotes = '';
          this.resolutionFile = null;
          this.actionLoading = false;
          this.loadDetail(id);
        },
        error: (err) => {
          this.actionError = err.error?.error ?? 'Status update failed.';
          this.actionLoading = false;
        }
      });
    } else {
      this.issueService.citizenStatusUpdate(id, this.selectedNextStatus, this.statusNotes.trim()).subscribe({
        next: () => {
          this.actionMessage = `Issue marked as ${this.selectedNextStatus}.`;
          this.statusNotes = '';
          this.actionLoading = false;
          this.loadDetail(id);
        },
        error: (err) => {
          this.actionError = err.error?.error ?? 'Status update failed.';
          this.actionLoading = false;
        }
      });
    }
  }

  submitFeedback(): void {
    if (!this.detail) return;
    this.clearAlerts();
    this.actionLoading = true;
    const id = this.detail.issue.id;
    this.issueService.submitFeedback(id, this.ratingStars, this.feedbackText.trim()).subscribe({
      next: () => {
        this.actionMessage = 'Thank you! Your rating was recorded and the issue is now Closed.';
        this.feedbackText = '';
        this.actionLoading = false;
        this.loadDetail(id);
      },
      error: (err) => {
        this.actionError = err.error?.error ?? 'Failed to submit rating.';
        this.actionLoading = false;
      }
    });
  }

  reopenIssue(): void {
    if (!this.detail || this.reopenReason.trim().length < 5) return;
    this.clearAlerts();
    this.actionLoading = true;
    const id = this.detail.issue.id;
    this.issueService.reopenIssue(id, this.reopenReason.trim()).subscribe({
      next: () => {
        this.actionMessage = 'Issue has been reopened and officers have been notified.';
        this.reopenReason = '';
        this.actionLoading = false;
        this.loadDetail(id);
      },
      error: (err) => {
        this.actionError = err.error?.error ?? 'Unable to reopen issue.';
        this.actionLoading = false;
      }
    });
  }

  markAsDuplicate(): void {
    if (!this.detail || !this.duplicateParentId) return;
    this.clearAlerts();
    this.actionLoading = true;
    const id = this.detail.issue.id;
    this.issueService.linkDuplicate(id, this.duplicateParentId, this.duplicateNotes.trim() || undefined).subscribe({
      next: () => {
        this.actionMessage = `Issue linked as duplicate of #${this.duplicateParentId}.`;
        this.duplicateParentId = null;
        this.duplicateNotes = '';
        this.actionLoading = false;
        this.loadDetail(id);
      },
      error: (err) => {
        this.actionError = err.error?.error ?? 'Failed to mark duplicate.';
        this.actionLoading = false;
      }
    });
  }

  private clearAlerts(): void {
    this.actionMessage = '';
    this.actionError = '';
  }
}
