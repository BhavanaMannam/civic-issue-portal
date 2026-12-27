import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-priority-badge',
  standalone: true,
  imports: [CommonModule],
  template: `<span class="badge" [ngClass]="cls">{{ priority }}</span>`
})
export class PriorityBadgeComponent {
  @Input() priority = 'Medium';
  get cls() {
    return {
      'bg-danger': this.priority === 'Critical',
      'bg-warning text-dark': this.priority === 'High',
      'bg-info text-dark': this.priority === 'Medium',
      'bg-secondary': this.priority === 'Low'
    };
  }
}

@Component({
  selector: 'app-status-badge',
  standalone: true,
  imports: [CommonModule],
  template: `
    <span class="badge" [ngClass]="cls">{{ status }}</span>
    <span *ngIf="isOverdue" class="badge bg-danger ms-1"><i class="bi bi-alarm"></i> OVERDUE</span>
  `
})
export class StatusBadgeComponent {
  @Input() status = 'Submitted';
  @Input() isOverdue = false;
  get cls() {
    return {
      'bg-secondary': this.status === 'Submitted' || this.status === 'Duplicate',
      'bg-primary': this.status === 'Triaged' || this.status === 'Assigned',
      'bg-warning text-dark': this.status === 'InProgress' || this.status === 'Reopened',
      'bg-success': this.status === 'Resolved',
      'bg-dark': this.status === 'Closed'
    };
  }
}
