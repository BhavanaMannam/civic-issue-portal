import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import * as L from 'leaflet';
import { PortalService } from '../../core/services/portal.service';
import { AuthService } from '../../core/services/auth.service';
import { CivicIssueSummary, IssueCategory, Ward } from '../../core/models/portal.models';
import { PriorityBadgeComponent, StatusBadgeComponent } from '../../shared/badges.component';

@Component({
  selector: 'app-issue-feed',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, PriorityBadgeComponent, StatusBadgeComponent],
  template: `
    <div class="container py-4">
      <div class="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
        <div>
          <h3 class="mb-0 fw-bold">Public Civic Issue Directory</h3>
          <small class="text-muted">Browse neighborhood infrastructure reports, upvote priorities, and track SLA timelines</small>
        </div>
        <div class="d-flex gap-2">
          <div class="btn-group">
            <button class="btn btn-outline-primary" [class.active]="viewMode() === 'list'" (click)="setView('list')">
              <i class="bi bi-list-ul"></i> List
            </button>
            <button class="btn btn-outline-primary" [class.active]="viewMode() === 'map'" (click)="setView('map')">
              <i class="bi bi-geo-alt-fill"></i> Map View
            </button>
          </div>
          <a *ngIf="auth.currentUser()?.role === 'Citizen'" routerLink="/report" class="btn btn-success">
            <i class="bi bi-plus-circle"></i> Report Issue
          </a>
        </div>
      </div>

      <!-- Filter Bar -->
      <div class="card shadow-sm mb-4">
        <div class="card-body">
          <div class="row g-2">
            <div class="col-md-3">
              <input [(ngModel)]="filters.search" (ngModelChange)="loadIssues()" class="form-control" placeholder="Search ticket, title, landmark..." />
            </div>
            <div class="col-md-2">
              <select [(ngModel)]="filters.wardId" (ngModelChange)="loadIssues()" class="form-select">
                <option value="">All Wards</option>
                <option *ngFor="let w of wards()" [value]="w.id">{{ w.wardNumber }} - {{ w.name }}</option>
              </select>
            </div>
            <div class="col-md-2">
              <select [(ngModel)]="filters.categoryId" (ngModelChange)="loadIssues()" class="form-select">
                <option value="">All Categories</option>
                <option *ngFor="let c of categories()" [value]="c.id">{{ c.name }}</option>
              </select>
            </div>
            <div class="col-md-2">
              <select [(ngModel)]="filters.status" (ngModelChange)="loadIssues()" class="form-select">
                <option value="">All Statuses</option>
                <option value="Submitted">Submitted</option>
                <option value="Assigned">Assigned</option>
                <option value="InProgress">InProgress</option>
                <option value="Resolved">Resolved</option>
                <option value="Closed">Closed</option>
                <option value="Reopened">Reopened</option>
              </select>
            </div>
            <div class="col-md-2">
              <select [(ngModel)]="filters.sortBy" (ngModelChange)="loadIssues()" class="form-select">
                <option value="newest">Newest First</option>
                <option value="upvotes">Most Upvoted</option>
                <option value="sla">Urgent SLA</option>
              </select>
            </div>
            <div class="col-md-1">
              <button class="btn btn-outline-secondary w-100" (click)="resetFilters()">Reset</button>
            </div>
          </div>
        </div>
      </div>

      <!-- Map View -->
      <div *ngIf="viewMode() === 'map'" class="card shadow-sm mb-4">
        <div class="card-body p-2">
          <div id="civic-map" style="height: 480px; width: 100%;"></div>
        </div>
      </div>

      <!-- List View -->
      <div *ngIf="viewMode() === 'list'" class="row g-3">
        <div class="col-md-6 col-lg-4" *ngFor="let issue of issues()">
          <div class="card h-100 shadow-sm border-0">
            <img *ngIf="issue.evidencePhotoUrl" [src]="portal.base + issue.evidencePhotoUrl" class="card-img-top" style="height:170px; object-fit:cover;" alt="Issue evidence" />
            <div class="card-body d-flex flex-column">
              <div class="d-flex justify-content-between align-items-center mb-2">
                <span class="badge bg-light text-dark border">{{ issue.ticketCode }}</span>
                <app-priority-badge [priority]="issue.priority" />
              </div>
              <h5 class="card-title mb-1">
                <a [routerLink]="['/issues', issue.id]" class="text-decoration-none text-dark">{{ issue.title }}</a>
              </h5>
              <p class="text-muted small mb-2">
                <i class="bi bi-tag"></i> {{ issue.category.name }} &bull;
                <i class="bi bi-geo-alt"></i> {{ issue.ward.wardNumber }} ({{ issue.addressLandmark }})
              </p>
              <p class="card-text small text-secondary flex-grow-1">{{ issue.description | slice:0:110 }}...</p>

              <div class="mb-2">
                <app-status-badge [status]="issue.status" [isOverdue]="issue.isOverdue" />
              </div>

              <div class="d-flex justify-content-between align-items-center pt-2 border-top">
                <button class="btn btn-sm btn-outline-primary" (click)="upvote(issue)">
                  <i class="bi bi-hand-thumbs-up-fill"></i> {{ issue.upvoteCount }}
                </button>
                <small class="text-muted">SLA: {{ issue.slaDueAt | date:'short' }}</small>
                <a [routerLink]="['/issues', issue.id]" class="btn btn-sm btn-link">Details &rarr;</a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `
})
export class IssueFeedComponent implements OnInit {
  portal = inject(PortalService);
  auth = inject(AuthService);

  wards = signal<Ward[]>([]);
  categories = signal<IssueCategory[]>([]);
  issues = signal<CivicIssueSummary[]>([]);
  viewMode = signal<'list' | 'map'>('list');

  filters = { search: '', wardId: '', categoryId: '', status: '', sortBy: 'newest' };
  private map?: L.Map;

  ngOnInit() {
    this.portal.getWards().subscribe(res => this.wards.set(res));
    this.portal.getCategories().subscribe(res => this.categories.set(res));
    this.loadIssues();
  }

  loadIssues() {
    this.portal.getIssues({ ...this.filters, pageSize: 30 }).subscribe(res => this.issues.set(res.items));
  }

  resetFilters() {
    this.filters = { search: '', wardId: '', categoryId: '', status: '', sortBy: 'newest' };
    this.loadIssues();
  }

  upvote(issue: CivicIssueSummary) {
    if (!this.auth.currentUser()) {
      alert('Please sign in to upvote issues.');
      return;
    }
    this.portal.toggleVote(issue.id).subscribe(res => {
      issue.upvoteCount = res.upvoteCount;
    });
  }

  setView(mode: 'list' | 'map') {
    this.viewMode.set(mode);
    if (mode === 'map') {
      setTimeout(() => this.initMap(), 50);
    }
  }

  private initMap() {
    if (this.map) this.map.remove();
    this.map = L.map('civic-map').setView([16.2355, 80.0505], 14);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(this.map);

    this.portal.getMapMarkers().subscribe(markers => {
      markers.forEach(m => {
        L.circleMarker([m.latitude, m.longitude], {
          radius: 9,
          color: m.isOverdue ? '#dc3545' : (m.status === 'Resolved' || m.status === 'Closed' ? '#198754' : '#0d6efd'),
          fillOpacity: 0.85
        })
          .addTo(this.map!)
          .bindPopup(`<strong>${m.ticketCode}</strong><br>${m.title}<br><small>${m.categoryName} | ${m.status} (${m.upvoteCount} upvotes)</small><br><a href="/issues/${m.id}">View Ticket</a>`);
      });
    });
  }
}
