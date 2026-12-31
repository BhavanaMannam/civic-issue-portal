import { Component, OnInit, effect, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { NotificationItem } from '../../../core/models/master-data.model';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  template: `
    <nav class="navbar navbar-expand-lg navbar-dark sticky-top civic-navbar">
      <div class="container">
        <a class="navbar-brand d-flex align-items-center gap-2 fw-bold" routerLink="/">
          <span class="brand-mark"><i class="bi bi-building-check"></i></span>
          <span>CivicPulse</span>
        </a>

        <button
          class="navbar-toggler border-0"
          type="button"
          (click)="mobileOpen = !mobileOpen"
          aria-label="Toggle navigation">
          <span class="navbar-toggler-icon"></span>
        </button>

        <div class="collapse navbar-collapse" [class.show]="mobileOpen">
          <ul class="navbar-nav me-auto mb-2 mb-lg-0 gap-lg-1">
            <li class="nav-item">
              <a class="nav-link" routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" (click)="mobileOpen = false">
                <i class="bi bi-compass me-1"></i>Public Issues
              </a>
            </li>
            @if (auth.isAuthenticated()) {
              <li class="nav-item">
                <a class="nav-link" routerLink="/report" routerLinkActive="active" (click)="mobileOpen = false">
                  <i class="bi bi-plus-circle me-1"></i>Report Issue
                </a>
              </li>
              <li class="nav-item">
                <a class="nav-link" routerLink="/my-issues" routerLinkActive="active" (click)="mobileOpen = false">
                  <i class="bi bi-journal-text me-1"></i>My Reports
                </a>
              </li>
            }
            @if (auth.isStaff()) {
              <li class="nav-item">
                <a class="nav-link" routerLink="/officer/queue" routerLinkActive="active" (click)="mobileOpen = false">
                  <i class="bi bi-kanban me-1"></i>Officer Queue
                </a>
              </li>
            }
            @if (auth.isAdmin()) {
              <li class="nav-item">
                <a class="nav-link" routerLink="/admin/dashboard" routerLinkActive="active" (click)="mobileOpen = false">
                  <i class="bi bi-graph-up-arrow me-1"></i>Admin Analytics
                </a>
              </li>
            }
          </ul>

          <div class="d-flex align-items-center gap-2 position-relative">
            @if (auth.isAuthenticated()) {
              <!-- Notification Bell -->
              <div class="position-relative">
                <button
                  type="button"
                  class="btn btn-sm btn-outline-light border-opacity-25 position-relative"
                  (click)="toggleNotifications()">
                  <i class="bi bi-bell"></i>
                  @if (notifications.unreadCount() > 0) {
                    <span class="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger notif-badge">
                      {{ notifications.unreadCount() > 9 ? '9+' : notifications.unreadCount() }}
                    </span>
                  }
                </button>

                @if (notifOpen) {
                  <div class="notif-panel shadow-lg">
                    <div class="d-flex justify-content-between align-items-center px-3 py-2 border-bottom bg-light">
                      <span class="fw-semibold small text-dark">Notifications</span>
                      @if (notifications.unreadCount() > 0) {
                        <button type="button" class="btn btn-link btn-sm p-0 text-decoration-none" (click)="markAllRead()">
                          Mark all read
                        </button>
                      }
                    </div>
                    <div class="notif-list">
                      @for (n of notifications.items(); track n.id) {
                        <button
                          type="button"
                          class="notif-item text-start w-100 border-0 border-bottom"
                          [class.unread]="!n.isRead"
                          (click)="openNotification(n)">
                          <div class="d-flex justify-content-between gap-2 mb-1">
                            <span class="fw-semibold small text-dark">{{ n.title }}</span>
                            <span class="text-muted" style="font-size: 0.7rem;">{{ n.createdAt | date:'shortDate' }}</span>
                          </div>
                          <div class="small text-muted">{{ n.message }}</div>
                        </button>
                      } @empty {
                        <div class="p-3 text-center small text-muted">You are all caught up!</div>
                      }
                    </div>
                  </div>
                }
              </div>

              <!-- User Profile Dropdown -->
              <div class="position-relative">
                <button
                  type="button"
                  class="btn btn-sm btn-light d-flex align-items-center gap-2"
                  (click)="userMenuOpen = !userMenuOpen; notifOpen = false">
                  <span class="avatar-circle bg-primary text-white" style="width:24px;height:24px;font-size:0.7rem;">
                    {{ initials }}
                  </span>
                  <span class="d-none d-md-inline fw-medium">{{ auth.currentUser()?.fullName }}</span>
                  <span class="badge bg-secondary-subtle text-dark d-none d-xl-inline">{{ auth.currentUser()?.role }}</span>
                </button>

                @if (userMenuOpen) {
                  <div class="user-menu shadow-lg">
                    <div class="px-3 py-2 border-bottom">
                      <div class="fw-semibold small text-dark">{{ auth.currentUser()?.fullName }}</div>
                      <div class="text-muted" style="font-size:0.75rem;">{{ auth.currentUser()?.email }}</div>
                      <span class="badge bg-primary-subtle text-primary mt-1">{{ auth.currentUser()?.role }}</span>
                    </div>
                    <button type="button" class="dropdown-item px-3 py-2 small text-danger d-flex align-items-center gap-2" (click)="logout()">
                      <i class="bi bi-box-arrow-right"></i>Sign Out
                    </button>
                  </div>
                }
              </div>
            } @else {
              <a class="btn btn-sm btn-outline-light" routerLink="/auth/login" (click)="mobileOpen = false">Sign In</a>
              <a class="btn btn-sm btn-warning fw-semibold text-dark" routerLink="/auth/register" (click)="mobileOpen = false">Register</a>
            }
          </div>
        </div>
      </div>
    </nav>
  `,
  styles: [`
    .civic-navbar {
      background: #0f2942;
      box-shadow: 0 2px 12px rgba(10, 28, 46, 0.25);
    }
    .brand-mark {
      width: 32px;
      height: 32px;
      border-radius: 8px;
      background: #0d9488;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: #fff;
      font-size: 1rem;
    }
    .nav-link.active {
      color: #fff !important;
      font-weight: 600;
      background: rgba(255, 255, 255, 0.12);
      border-radius: 0.5rem;
    }
    .notif-badge {
      font-size: 0.62rem;
    }
    .notif-panel {
      position: absolute;
      right: 0;
      top: calc(100% + 8px);
      width: 340px;
      max-width: calc(100vw - 2rem);
      background: #fff;
      border: 1px solid #e2e8f0;
      border-radius: 0.75rem;
      overflow: hidden;
      z-index: 1050;
    }
    .notif-list {
      max-height: 340px;
      overflow-y: auto;
    }
    .notif-item {
      padding: 0.7rem 0.9rem;
      background: #fff;
      transition: background 0.15s ease;
    }
    .notif-item:hover {
      background: #f8fafc;
    }
    .notif-item.unread {
      background: #eff6ff;
    }
    .user-menu {
      position: absolute;
      right: 0;
      top: calc(100% + 8px);
      width: 230px;
      background: #fff;
      border: 1px solid #e2e8f0;
      border-radius: 0.75rem;
      overflow: hidden;
      z-index: 1050;
    }
  `]
})
export class NavbarComponent implements OnInit {
  readonly auth = inject(AuthService);
  readonly notifications = inject(NotificationService);
  private readonly router = inject(Router);

  mobileOpen = false;
  notifOpen = false;
  userMenuOpen = false;

  constructor() {
    effect(() => {
      if (this.auth.isAuthenticated()) {
        this.notifications.refreshUnreadCount().subscribe({ error: () => {} });
      } else {
        this.notifications.clearLocal();
      }
    });
  }

  ngOnInit(): void {
    if (this.auth.isAuthenticated()) {
      this.notifications.refreshUnreadCount().subscribe({ error: () => {} });
    }
  }

  get initials(): string {
    const name = this.auth.currentUser()?.fullName ?? 'U';
    return name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0].toUpperCase())
      .join('');
  }

  toggleNotifications(): void {
    this.notifOpen = !this.notifOpen;
    this.userMenuOpen = false;
    if (this.notifOpen) {
      this.notifications.loadNotifications().subscribe({ error: () => {} });
    }
  }

  openNotification(n: NotificationItem): void {
    if (!n.isRead) {
      this.notifications.markAsRead(n.id).subscribe({ error: () => {} });
    }
    this.notifOpen = false;
    if (n.issueId) {
      this.router.navigate(['/issues', n.issueId]);
    }
  }

  markAllRead(): void {
    this.notifications.markAllAsRead().subscribe({ error: () => {} });
  }

  logout(): void {
    this.userMenuOpen = false;
    this.notifOpen = false;
    this.notifications.clearLocal();
    this.auth.logout(true);
  }
}
