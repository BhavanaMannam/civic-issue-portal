import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { StatusHistoryItem } from '../../../core/models/issue.model';

@Component({
  selector: 'app-status-timeline',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="timeline">
      @for (item of history; track item.id; let last = $last) {
        <div class="timeline-item" [class.last]="last">
          <div class="timeline-marker" [ngClass]="'marker-' + item.newStatus.toLowerCase()">
            <i class="bi" [ngClass]="statusIcon(item.newStatus)"></i>
          </div>
          <div class="timeline-content">
            <div class="d-flex flex-wrap justify-content-between align-items-center gap-1 mb-1">
              <div class="d-flex align-items-center gap-2">
                <span class="status-pill" [ngClass]="'status-' + item.newStatus.toLowerCase()">
                  {{ item.newStatus }}
                </span>
                @if (item.oldStatus) {
                  <span class="small text-muted">from {{ item.oldStatus }}</span>
                }
              </div>
              <span class="small text-muted tabular-nums">{{ item.changedAt | date:'medium' }}</span>
            </div>
            @if (item.notes) {
              <p class="mb-1 small text-dark">{{ item.notes }}</p>
            }
            <div class="small text-muted">
              <i class="bi bi-person me-1"></i>{{ item.changedByName }}
              <span class="badge bg-light text-secondary border ms-1">{{ item.changedByRole }}</span>
            </div>
          </div>
        </div>
      } @empty {
        <p class="text-muted small mb-0">No status updates recorded yet.</p>
      }
    </div>
  `,
  styles: [`
    .timeline {
      position: relative;
      padding-left: 0.25rem;
    }
    .timeline-item {
      position: relative;
      display: flex;
      gap: 1rem;
      padding-bottom: 1.25rem;
    }
    .timeline-item:not(.last)::before {
      content: '';
      position: absolute;
      left: 15px;
      top: 32px;
      bottom: 0;
      width: 2px;
      background: #e2e8f0;
    }
    .timeline-marker {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 0.85rem;
      flex-shrink: 0;
      z-index: 1;
      border: 2px solid #fff;
      box-shadow: 0 0 0 1px #cbd5e1;
    }
    .marker-submitted { background: #e2e8f0; color: #334155; }
    .marker-triaged { background: #ede9fe; color: #6d28d9; }
    .marker-assigned { background: #e0f2fe; color: #0369a1; }
    .marker-inprogress { background: #fef3c7; color: #b45309; }
    .marker-resolved { background: #dcfce7; color: #15803d; }
    .marker-closed { background: #ccfbf1; color: #0f766e; }
    .marker-reopened { background: #ffe4e6; color: #be123c; }
    .marker-duplicate { background: #e2e8f0; color: #475569; }
    .marker-rejected { background: #e2e8f0; color: #475569; }
    .timeline-content {
      flex: 1;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 0.6rem;
      padding: 0.7rem 0.9rem;
    }
  `]
})
export class StatusTimelineComponent {
  @Input({ required: true }) history: StatusHistoryItem[] = [];

  statusIcon(status: string): string {
    switch (status) {
      case 'Submitted': return 'bi-send';
      case 'Triaged': return 'bi-funnel';
      case 'Assigned': return 'bi-person-check';
      case 'InProgress': return 'bi-tools';
      case 'Resolved': return 'bi-check-lg';
      case 'Closed': return 'bi-patch-check-fill';
      case 'Reopened': return 'bi-arrow-counterclockwise';
      case 'Duplicate': return 'bi-layers';
      case 'Rejected': return 'bi-x-lg';
      default: return 'bi-circle';
    }
  }
}
