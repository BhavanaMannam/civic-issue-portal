import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PortalService } from '../../core/services/portal.service';
import { AuthService } from '../../core/services/auth.service';
import { CivicIssueDetail } from '../../core/models/portal.models';
import { PriorityBadgeComponent, StatusBadgeComponent } from '../../shared/badges.component';

@Component({
  selector: 'app-issue-detail',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, PriorityBadgeComponent, StatusBadgeComponent],
  template: `
    <div class="container py-4" *ngIf="issue() as item">
      <a routerLink="/" class="btn btn-sm btn-outline-secondary mb-3">&larr; Back to Feed</a>

      <div class="row g-4">
        <div class="col-lg-8">
          <div class="card shadow-sm mb-4">
            <div class="card-body p-4">
              <div class="d-flex justify-content-between align-items-center mb-2">
                <span class="badge bg-dark fs-6">{{ item.ticketCode }}</span>
                <div>
                  <app-priority-badge [priority]="item.priority" class="me-2" />
                  <app-status-badge [status]="item.status" [isOverdue]="item.isOverdue" />
                </div>
              </div>

              <h3 class="fw-bold mt-2">{{ item.title }}</h3>
              <p class="text-muted small">
                Reported by <strong>{{ item.reporter.fullName }}</strong> on {{ item.createdAt | date:'medium' }} |
                SLA Target: <strong>{{ item.slaDueAt | date:'medium' }}</strong>
              </p>
              <p class="lead fs-6">{{ item.description }}</p>

              <div class="bg-light p-3 rounded mb-3 small">
                <strong>Ward:</strong> {{ item.ward.wardNumber }} - {{ item.ward.name }} ({{ item.ward.zoneName }}) <br>
                <strong>Category:</strong> {{ item.category.name }} ({{ item.category.departmentName }}) <br>
                <strong>Landmark:</strong> {{ item.addressLandmark }} <br>
                <strong>Assigned Officer:</strong> {{ item.assignedOfficer?.fullName || 'Pending Triage' }}
              </div>

              <!-- Before & After Photos -->
              <div class="row g-3 mb-3" *ngIf="item.evidencePhotoUrl || item.resolutionPhotoUrl">
                <div class="col-md-6" *ngIf="item.evidencePhotoUrl">
                  <div class="border rounded p-2">
                    <span class="badge bg-secondary mb-2">Before (Citizen Evidence)</span>
                    <img [src]="portal.base + item.evidencePhotoUrl" class="img-fluid rounded" />
                  </div>
                </div>
                <div class="col-md-6" *ngIf="item.resolutionPhotoUrl">
                  <div class="border rounded p-2 border-success">
                    <span class="badge bg-success mb-2">After (Resolution Proof)</span>
                    <img [src]="portal.base + item.resolutionPhotoUrl" class="img-fluid rounded" />
                  </div>
                </div>
              </div>

              <button class="btn" [ngClass]="item.userHasVoted ? 'btn-primary' : 'btn-outline-primary'" (click)="vote(item)">
                <i class="bi bi-hand-thumbs-up-fill"></i> {{ item.userHasVoted ? 'Upvoted' : 'Upvote / Me Too' }} ({{ item.upvoteCount }})
              </button>
            </div>
          </div>

          <!-- Citizen Feedback / Reopen Card -->
          <div class="card border-success shadow-sm mb-4" *ngIf="isOwner(item) && item.status === 'Resolved'">
            <div class="card-header bg-success text-white fw-bold">Verify Resolution & Close Ticket</div>
            <div class="card-body">
              <div class="row g-3">
                <div class="col-md-6 border-end">
                  <h6>Satisfied with the fix?</h6>
                  <select [(ngModel)]="rating" class="form-select mb-2">
                    <option [ngValue]="5">5 Stars - Excellent</option>
                    <option [ngValue]="4">4 Stars - Good</option>
                    <option [ngValue]="3">3 Stars - Acceptable</option>
                    <option [ngValue]="2">2 Stars - Poor</option>
                    <option [ngValue]="1">1 Star - Unsatisfactory</option>
                  </select>
                  <input [(ngModel)]="feedbackText" class="form-control mb-2" placeholder="Optional feedback..." />
                  <button class="btn btn-success btn-sm" (click)="closeWithRating(item.id)">Confirm & Close</button>
                </div>
                <div class="col-md-6" *ngIf="item.canReopen">
                  <h6 class="text-danger">Issue still not fixed? (7-Day Window)</h6>
                  <input [(ngModel)]="reopenReason" class="form-control mb-2" placeholder="Reason for reopening..." />
                  <button class="btn btn-outline-danger btn-sm" (click)="reopen(item.id)">Reopen Ticket</button>
                </div>
              </div>
            </div>
          </div>

          <!-- Comments -->
          <div class="card shadow-sm">
            <div class="card-header fw-bold">Public Discussion & Official Notes ({{ item.comments.length }})</div>
            <div class="card-body">
              <div *ngFor="let c of item.comments" class="p-3 mb-2 rounded" [ngClass]="c.isOfficialNote ? 'bg-primary-subtle border border-primary' : 'bg-light'">
                <div class="d-flex justify-content-between small mb-1">
                  <strong>{{ c.authorName }} <span class="badge bg-dark" *ngIf="c.isOfficialNote">{{ c.authorRole }}</span></strong>
                  <span class="text-muted">{{ c.createdAt | date:'short' }}</span>
                </div>
                <div>{{ c.commentText }}</div>
              </div>

              <div class="input-group mt-3" *ngIf="auth.currentUser()">
                <input [(ngModel)]="commentText" class="form-control" placeholder="Write a comment or status question..." />
                <button class="btn btn-primary" (click)="postComment(item.id)">Post</button>
              </div>
            </div>
          </div>
        </div>

        <!-- Audit Timeline -->
        <div class="col-lg-4">
          <div class="card shadow-sm">
            <div class="card-header fw-bold"><i class="bi bi-clock-history"></i> Immutable Status Timeline</div>
            <div class="card-body">
              <div *ngFor="let t of item.timeline" class="border-start border-3 border-primary ps-3 pb-3">
                <div class="fw-bold text-primary">{{ t.newStatus }}</div>
                <div class="small">{{ t.notes }}</div>
                <div class="text-muted" style="font-size: 0.78rem;">
                  By {{ t.changedBy }} ({{ t.changedByRole }}) &bull; {{ t.changedAt | date:'short' }}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `
})
export class IssueDetailComponent implements OnInit {
  private route = inject(ActivatedRoute);
  portal = inject(PortalService);
  auth = inject(AuthService);

  issue = signal<CivicIssueDetail | null>(null);
  commentText = '';
  rating = 5;
  feedbackText = '';
  reopenReason = '';

  ngOnInit() {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.load(id);
  }

  load(id: number) {
    this.portal.getIssueById(id).subscribe(res => this.issue.set(res));
  }

  isOwner(item: CivicIssueDetail) {
    return this.auth.currentUser()?.userId === item.reporter.id;
  }

  vote(item: CivicIssueDetail) {
    if (!this.auth.currentUser()) return;
    this.portal.toggleVote(item.id).subscribe(res => {
      item.userHasVoted = res.voted;
      item.upvoteCount = res.upvoteCount;
    });
  }

  postComment(id: number) {
    if (!this.commentText.trim()) return;
    this.portal.addComment(id, this.commentText).subscribe(() => {
      this.commentText = '';
      this.load(id);
    });
  }

  closeWithRating(id: number) {
    this.portal.submitFeedback(id, this.rating, this.feedbackText).subscribe(() => this.load(id));
  }

  reopen(id: number) {
    if (!this.reopenReason.trim()) return;
    this.portal.reopenIssue(id, this.reopenReason).subscribe(() => this.load(id));
  }
}
