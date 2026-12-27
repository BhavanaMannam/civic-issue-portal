import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { PortalService } from '../../core/services/portal.service';
import { PriorityBadgeComponent, StatusBadgeComponent } from '../../shared/badges.component';

@Component({
  selector: 'app-officer-queue',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, PriorityBadgeComponent, StatusBadgeComponent],
  template: `
    <div class="container py-4">
      <h3 class="fw-bold mb-3"><i class="bi bi-tools"></i> My Assigned Field Queue (Ordered by SLA Urgency)</h3>

      <div class="row g-3">
        <div class="col-md-6" *ngFor="let item of queue()">
          <div class="card shadow-sm h-100" [class.border-danger]="item.isOverdue">
            <div class="card-body">
              <div class="d-flex justify-content-between mb-2">
                <span class="badge bg-dark">{{ item.ticketCode }}</span>
                <div>
                  <app-priority-badge [priority]="item.priority" class="me-1" />
                  <app-status-badge [status]="item.status" [isOverdue]="item.isOverdue" />
                </div>
              </div>
              <h5><a [routerLink]="['/issues', item.id]" class="text-decoration-none">{{ item.title }}</a></h5>
              <p class="small text-muted mb-2">{{ item.wardName }} &bull; {{ item.addressLandmark }}</p>
              <p class="small">{{ item.description }}</p>

              <div class="alert py-1 px-2 small" [ngClass]="item.isOverdue ? 'alert-danger' : 'alert-info'">
                SLA Deadline: <strong>{{ item.slaDueAt | date:'short' }}</strong>
                ({{ item.hoursRemaining > 0 ? item.hoursRemaining + ' hrs left' : 'OVERDUE' }})
              </div>

              <div *ngIf="item.status !== 'Resolved'" class="border-top pt-3 mt-2">
                <div class="row g-2 mb-2">
                  <div class="col-5">
                    <select [(ngModel)]="updates[item.id].status" class="form-select form-select-sm">
                      <option value="InProgress">InProgress</option>
                      <option value="Resolved">Resolved</option>
                    </select>
                  </div>
                  <div class="col-7">
                    <input type="file" accept=".jpg,.jpeg,.png" (change)="onPhoto(item.id, $event)" class="form-control form-control-sm" />
                  </div>
                </div>
                <div class="input-group input-group-sm">
                  <input [(ngModel)]="updates[item.id].notes" class="form-control" placeholder="Field remarks / resolution summary..." />
                  <button class="btn btn-success" (click)="submitUpdate(item.id)">Update</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `
})
export class OfficerQueueComponent implements OnInit {
  private portal = inject(PortalService);
  queue = signal<any[]>([]);
  updates: Record<number, { status: string; notes: string; photo?: File }> = {};

  ngOnInit() { this.load(); }

  load() {
    this.portal.getOfficerQueue().subscribe(res => {
      res.forEach(r => {
        this.updates[r.id] = { status: r.status === 'Assigned' ? 'InProgress' : 'Resolved', notes: '' };
      });
      this.queue.set(res);
    });
  }

  onPhoto(id: number, e: Event) {
    this.updates[id].photo = (e.target as HTMLInputElement).files?.[0];
  }

  submitUpdate(id: number) {
    const u = this.updates[id];
    if (!u.notes.trim()) {
      alert('Please enter field remarks before updating status.');
      return;
    }
    const fd = new FormData();
    fd.append('newStatus', u.status);
    fd.append('notes', u.notes);
    if (u.photo) fd.append('resolutionPhoto', u.photo);

    this.portal.updateStatus(id, fd).subscribe(() => this.load());
  }
}
