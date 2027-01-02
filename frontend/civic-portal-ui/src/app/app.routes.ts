import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { roleGuard } from './core/guards/role.guard';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./features/public-issues/issue-feed/issue-feed.component').then((m) => m.IssueFeedComponent)
  },
  {
    path: 'issues',
    loadComponent: () =>
      import('./features/public-issues/issue-feed/issue-feed.component').then((m) => m.IssueFeedComponent)
  },
  {
    path: 'issues/:id',
    loadComponent: () =>
      import('./features/public-issues/issue-detail/issue-detail.component').then((m) => m.IssueDetailComponent)
  },
  {
    path: 'login',
    redirectTo: 'auth/login',
    pathMatch: 'full'
  },
  {
    path: 'register',
    redirectTo: 'auth/register',
    pathMatch: 'full'
  },
  {
    path: 'auth/login',
    loadComponent: () =>
      import('./features/auth/login/login.component').then((m) => m.LoginComponent)
  },
  {
    path: 'auth/register',
    loadComponent: () =>
      import('./features/auth/register/register.component').then((m) => m.RegisterComponent)
  },
  {
    path: 'report',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/citizen/report-issue/report-issue.component').then((m) => m.ReportIssueComponent)
  },
  {
    path: 'my-issues',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/citizen/my-issues/my-issues.component').then((m) => m.MyIssuesComponent)
  },
  {
    path: 'officer/queue',
    canActivate: [authGuard, roleGuard],
    data: { roles: ['FieldOfficer', 'Admin'] },
    loadComponent: () =>
      import('./features/officer/officer-queue/officer-queue.component').then((m) => m.OfficerQueueComponent)
  },
  {
    path: 'admin/dashboard',
    canActivate: [authGuard, roleGuard],
    data: { roles: ['Admin'] },
    loadComponent: () =>
      import('./features/admin/admin-dashboard/admin-dashboard.component').then((m) => m.AdminDashboardComponent)
  },
  { path: '**', redirectTo: '' }
];
