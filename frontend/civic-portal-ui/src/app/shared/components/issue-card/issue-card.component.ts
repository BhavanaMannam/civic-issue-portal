import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { IssueSummary, VoteToggleResponse, resolveAssetUrl } from '../../../core/models/issue.model';
import { SlaBadgeComponent } from '../sla-badge/sla-badge.component';
import { UpvoteButtonComponent } from '../upvote-button/upvote-button.component';

@Component({
  selector: 'app-issue-card',
  standalone: true,
  imports: [CommonModule, RouterLink, SlaBadgeComponent, UpvoteButtonComponent],
  template: `
    <article class="civic-card civic-card-interactive h-100 d-flex flex-column overflow-hidden">
      @if (evidenceSrc) {
        <a [routerLink]="['/issues', issue.id]" class="card-photo-wrap">
          <img [src]="evidenceSrc" [alt]="issue.title" class="card-photo" />
          <span class="ticket-overlay tabular-nums">{{ issue.ticketCode }}</span>
        </a>
      }

      <div class="p-3 d-flex flex-column flex-grow-1">
        <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
          <div class="d-flex flex-wrap align-items-center gap-1">
            @if (!evidenceSrc) {
              <span class="badge bg-light text-dark border tabular-nums fw-semibold">{{ issue.ticketCode }}</span>
            }
            <span class="status-pill" [ngClass]="'status-' + issue.status.toLowerCase()">
              {{ issue.status }}
            </span>
            <span class="priority-pill" [ngClass]="'priority-' + issue.priority.toLowerCase()">
              {{ issue.priority }}
            </span>
          </div>
          <app-sla-badge
            [slaStatus]="issue.slaStatus"
            [remainingHours]="issue.slaRemainingHours"
            [dueAt]="issue.slaDueAt" />
        </div>

        <a [routerLink]="['/issues', issue.id]" class="text-decoration-none text-dark mb-1">
          <h6 class="fw-bold mb-1 line-clamp-2">{{ issue.title }}</h6>
        </a>

        <p class="small text-muted mb-3 line-clamp-2 flex-grow-1">{{ issue.description }}</p>

        <div class="d-flex flex-wrap gap-2 small text-muted mb-3">
          <span class="category-chip" [style.--chip-color]="issue.categoryColor">
            <i class="bi" [ngClass]="issue.categoryIcon"></i>
            {{ issue.categoryName }}
          </span>
          <span class="d-inline-flex align-items-center gap-1">
            <i class="bi bi-geo-alt"></i>{{ issue.wardNumber }} &bull; {{ issue.addressLandmark }}
          </span>
        </div>

        <div class="d-flex justify-content-between align-items-center pt-2 border-top mt-auto">
          <div class="d-flex align-items-center gap-2">
            <app-upvote-button
              [issueId]="issue.id"
              [count]="issue.upvoteCount"
              [hasUpvoted]="issue.hasUpvoted"
              (voted)="voted.emit($event)" />
            <a [routerLink]="['/issues', issue.id]" class="btn btn-sm btn-link text-muted text-decoration-none px-1">
              <i class="bi bi-chat-dots me-1"></i>{{ issue.commentCount }}
            </a>
          </div>
          <div class="small text-muted tabular-nums">{{ issue.createdAt | date:'MMM d' }}</div>
        </div>
      </div>
    </article>
  `,
  styles: [`
    .card-photo-wrap {
      position: relative;
      display: block;
      height: 155px;
      overflow: hidden;
      background: #e2e8f0;
    }
    .card-photo {
      width: 100%;
      height: 100%;
      object-fit: cover;
      transition: transform 0.3s ease;
    }
    .card-photo-wrap:hover .card-photo {
      transform: scale(1.04);
    }
    .ticket-overlay {
      position: absolute;
      left: 10px;
      bottom: 10px;
      background: rgba(15, 41, 66, 0.85);
      color: #fff;
      font-size: 0.72rem;
      font-weight: 700;
      padding: 0.2rem 0.55rem;
      border-radius: 0.375rem;
    }
    .line-clamp-2 {
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .category-chip {
      display: inline-flex;
      align-items: center;
      gap: 0.3rem;
      font-weight: 600;
      color: var(--chip-color, #1d5d9b);
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 999px;
      padding: 0.1rem 0.55rem;
      font-size: 0.74rem;
    }
  `]
})
export class IssueCardComponent {
  @Input({ required: true }) issue!: IssueSummary;
  @Output() voted = new EventEmitter<VoteToggleResponse>();

  get evidenceSrc(): string | null {
    return resolveAssetUrl(this.issue.evidencePhotoUrl);
  }
}
