import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { IssueService } from '../../../core/services/issue.service';
import { AuthService } from '../../../core/services/auth.service';
import { VoteToggleResponse } from '../../../core/models/issue.model';

@Component({
  selector: 'app-upvote-button',
  standalone: true,
  imports: [CommonModule],
  template: `
    <button
      type="button"
      class="btn btn-sm upvote-btn"
      [class.voted]="hasUpvoted"
      [disabled]="loading"
      [title]="auth.isAuthenticated() ? (hasUpvoted ? 'Remove upvote' : 'Upvote this issue') : 'Sign in to upvote'"
      (click)="onToggle($event)">
      <i class="bi" [ngClass]="hasUpvoted ? 'bi-hand-thumbs-up-fill' : 'bi-hand-thumbs-up'"></i>
      <span class="tabular-nums fw-semibold">{{ count }}</span>
      @if (showLabel) {
        <span>{{ hasUpvoted ? 'Upvoted' : 'Upvote' }}</span>
      }
    </button>
  `,
  styles: [`
    .upvote-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      border: 1px solid #cbd5e1;
      background: #fff;
      color: #334155;
      border-radius: 999px;
      padding: 0.25rem 0.65rem;
      font-size: 0.8rem;
      transition: all 0.15s ease;
    }
    .upvote-btn:hover:not(:disabled) {
      border-color: #1d5d9b;
      color: #1d5d9b;
      background: #f0f7ff;
    }
    .upvote-btn.voted {
      border-color: #1d5d9b;
      background: #1d5d9b;
      color: #fff;
    }
  `]
})
export class UpvoteButtonComponent {
  @Input({ required: true }) issueId!: number;
  @Input() count = 0;
  @Input() hasUpvoted = false;
  @Input() showLabel = false;
  @Output() voted = new EventEmitter<VoteToggleResponse>();

  readonly auth = inject(AuthService);
  private readonly issueService = inject(IssueService);
  private readonly router = inject(Router);
  loading = false;

  onToggle(event: Event): void {
    event.stopPropagation();
    event.preventDefault();

    if (!this.auth.isAuthenticated()) {
      this.router.navigate(['/auth/login'], { queryParams: { returnUrl: this.router.url } });
      return;
    }

    if (this.loading) return;
    this.loading = true;

    this.issueService.toggleUpvote(this.issueId).subscribe({
      next: (res) => {
        this.count = res.upvoteCount;
        this.hasUpvoted = res.hasUpvoted;
        this.voted.emit(res);
        this.loading = false;
      },
      error: () => {
        this.loading = false;
      }
    });
  }
}
