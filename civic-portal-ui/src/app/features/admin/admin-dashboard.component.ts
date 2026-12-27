import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { PortalService } from '../../core/services/portal.service';
import { CivicIssueSummary } from '../../core/models/portal.models';
import { PriorityBadgeComponent, StatusBadgeComponent } from '../../shared/badges.component';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, PriorityBadgeComponent, StatusBadgeComponent],
  template: `
    <div class="container py-4">
      <div class="d-flex justify-content-between align-items-center mb-3">
        <h3 class="fw-bold mb-0"><i class="bi bi-speedometer2"></i> Municipal Command & SLA Analytics</h3>
        <button class="btn btn-outline-success" (click)="downloadCsv()">
          <i class="bi bi-file-earmark-spreadsheet"></i> Export CSV Report
        </button>
      </div>

      <!-- KPI Cards -->
      <div class="row g-3 mb-4" *ngIf="analytics() as a">
        <div class="col-md-2">
          <div class="card text-center shadow-sm"><div class="card-body">
            <div class="text-muted small">Total Issues</div>
            <h3 class="fw-bold mb-0">{{ a.summary.totalIssues }}</h3>
          </div></div>
        </div>
        <div class="col-md-2">
          <div class="card text-center shadow-sm"><div class="card-body">
            <div class="text-muted small">Open</div>
            <h3 class="fw-bold text-primary mb-0">{{ a.summary.openIssues }}</h3>
          </div></div>
        </div>
        <div class="col-md-2">
          <div class="card text-center shadow-sm"><div class="card-body">
            <div class="text-muted small">Resolved</div>
            <h3 class="fw-bold text-success mb-0">{{ a.summary.resolvedIssues }}</h3>
          </div></div>
        </div>
        <div class="col-md-2">
          <div class="card text-center shadow-sm border-danger"><div class="card-body">
            <div class="text-muted small">Overdue SLA</div>
            <h3 class="fw-bold text-danger mb-0">{{ a.summary.overdueIssues }}</h3>
          </div></div>
        </div>
        <div class="col-md-2">
          <div class="card text-center shadow-sm"><div class="card-body">
            <div class="text-muted small">Avg Turnaround</div>
            <h3 class="fw-bold mb-0">{{ a.summary.avgResolutionHours }}h</h3>
          </div></div>
        </div>
        <div class="col-md-2">
          <div class="card text-center shadow-sm"><div class="card-body">
            <div class="text-muted small">SLA Compliance</div>
            <h3 class="fw-bold text-info mb-0">{{ a.summary.slaCompliancePct }}%</h3>
          </div></div>
        </div>
      </div>

      <!-- Triage & Assignment Table -->
      <div class="card shadow-sm mb-4">
        <div class="card-header fw-bold bg-white">Incoming & Active Issues Triage</div>
        <div class="table-responsive">
          <table class="table table-hover align-middle mb-0">
            <thead class="table-light">
              <tr>
                <th>Ticket</th>
                <th>Issue & Ward</th>
                <th>Upvotes</th>
                <th>Status</th>
                <th>Priority</th>
                <th>Assign Officer</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let i of issues()">
                <td><a [routerLink]="['/issues', i.id]" class="fw-bold">{{ i.ticketCode }}</a></td>
                <td>
                  <div>{{ i.title }}</div>
                  <small class="text-muted">{{ i.ward.wardNumber }} &bull; {{ i.category.name }}</small>
                </td>
                <td><span class="badge bg-light text-dark border">{{ i.upvoteCount }}</span></td>
                <td><app-status-badge [status]="i.status" [isOverdue]="i.isOverdue" /></td>
                <td>
                  <select [(ngModel)]="assignState[i.id].priority" class="form-select form-select-sm">
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Critical">Critical</option>
                  </select>
                </td>
                <td>
                  <select [(ngModel)]="assignState[i.id].officerId" class="form-select form-select-sm">
                    <option [ngValue]="null">-- Select Officer --</option>
                    <option *ngFor="let o of officers()" [ngValue]="o.id">{{ o.fullName }} ({{ o.department }})</option>
                  </select>
                </td>
                <td>
                  <button class="btn btn-sm btn-primary" (click)="assign(i.id)">Assign</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Ward Accountability Table -->
      <div class="card shadow-sm" *ngIf="analytics() as a">
        <div class="card-header fw-bold bg-white">Ward-Level Accountability Scorecard</div>
        <div class="table-responsive">
          <table class="table table-sm mb-0">
            <thead><tr><th>Ward</th><th>Total</th><th>Open</th><th>Resolved</th><th>Overdue</th></tr></thead>
            <tbody>
              <tr *ngFor="let w of a.byWard">
                <td>{{ w.ward }}</td><td>{{ w.total }}</td><td>{{ w.open }}</td><td>{{ w.resolved }}</td>
                <td><span class="badge" [ngClass]="w.overdue > 0 ? 'bg-danger' : 'bg-success'">{{ w.overdue }}</span></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `
})
export class AdminDashboardComponent implements OnInit {
  private portal = inject(PortalService);

  analytics = signal<any>(null);
  issues = signal<CivicIssueSummary[]>([]);
  officers = signal<any[]>([]);
  assignState: Record<number, { priority: string; officerId: number | null }> = {};

  ngOnInit() {
    this.loadAll();
  }

  loadAll() {
    this.portal.getAnalytics().subscribe(res => this.analytics.set(res));
    this.portal.getOfficers().subscribe(res => this.officers.set(res));
    this.portal.getIssues({ pageSize: 50, sortBy: 'sla' }).subscribe(res => {
      res.items.forEach(item => {
        this.assignState[item.id] = { priority: item.priority, officerId: null };
      });
      this.issues.set(res.items);
    });
  }

  assign(id: number) {
    const s = this.assignState[id];
    if (!s.officerId) {
      alert('Please select a Field Officer first.');
      return;
    }
    this.portal.assignIssue(id, { priority: s.priority, assignedOfficerId: s.officerId }).subscribe(() => this.loadAll());
  }

  downloadCsv() {
    this.portal.exportCsv().subscribe(blob => {
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `civic-issues-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
    });
  }
}
