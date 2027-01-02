import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SlaStatus } from '../../../core/models/issue.model';

@Component({
  selector: 'app-sla-badge',
  standalone: true,
  imports: [CommonModule],
  template: `
    <span class="sla-badge" [ngClass]="badgeClass" [title]="tooltipText">
      <i class="bi" [ngClass]="iconClass"></i>
      <span>{{ label }}</span>
    </span>
  `,
  styles: [`
    .sla-badge {
      display: inline-flex;
      align-items: center;
      gap: 0.3rem;
      font-size: 0.72rem;
      font-weight: 600;
      padding: 0.25rem 0.6rem;
      border-radius: 999px;
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
    }
    .sla-ontrack { background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; }
    .sla-atrisk { background: #fffbeb; color: #b45309; border: 1px solid #fde68a; }
    .sla-overdue { background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; }
    .sla-met { background: #e0f2fe; color: #0369a1; border: 1px solid #bae6fd; }
    .sla-breached { background: #fee2e2; color: #991b1b; border: 1px solid #fca5a5; }
    .sla-cancelled { background: #f1f5f9; color: #64748b; border: 1px solid #cbd5e1; }
  `]
})
export class SlaBadgeComponent {
  @Input({ required: true }) slaStatus!: SlaStatus;
  @Input() remainingHours = 0;
  @Input() dueAt?: string;

  get badgeClass(): string {
    switch (this.slaStatus) {
      case 'OnTrack': return 'sla-ontrack';
      case 'AtRisk': return 'sla-atrisk';
      case 'Overdue': return 'sla-overdue';
      case 'Met': return 'sla-met';
      case 'Breached': return 'sla-breached';
      default: return 'sla-cancelled';
    }
  }

  get iconClass(): string {
    switch (this.slaStatus) {
      case 'OnTrack': return 'bi-clock';
      case 'AtRisk': return 'bi-exclamation-triangle-fill';
      case 'Overdue': return 'bi-alarm-fill';
      case 'Met': return 'bi-check-circle-fill';
      case 'Breached': return 'bi-x-circle-fill';
      default: return 'bi-slash-circle';
    }
  }

  get label(): string {
    const abs = Math.abs(this.remainingHours);
    const fmt = abs >= 24 ? `${Math.round(abs / 24 * 10) / 10}d` : `${Math.round(abs * 10) / 10}h`;
    switch (this.slaStatus) {
      case 'OnTrack': return `On Track (${fmt})`;
      case 'AtRisk': return `Due Soon (${fmt})`;
      case 'Overdue': return `Overdue ${fmt}`;
      case 'Met': return 'SLA Met';
      case 'Breached': return 'SLA Breached';
      default: return 'Cancelled';
    }
  }

  get tooltipText(): string {
    return this.dueAt ? `SLA Target: ${new Date(this.dueAt).toLocaleString()}` : this.label;
  }
}
