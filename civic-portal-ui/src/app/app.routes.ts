import { Routes } from '@angular/router';
import { IssueFeedComponent } from './features/issues/issue-feed.component';
import { LoginComponent } from './features/auth/login.component';
import { ReportIssueComponent } from './features/issues/report-issue.component';
import { IssueDetailComponent } from './features/issues/issue-detail.component';
import { OfficerQueueComponent } from './features/officer/officer-queue.component';
import { AdminDashboardComponent } from './features/admin/admin-dashboard.component';
import { roleGuard } from './core/guards/role.guard';

export const routes: Routes = [
  { path: '', component: IssueFeedComponent },
  { path: 'login', component: LoginComponent },
  { path: 'report', component: ReportIssueComponent, canActivate: [roleGuard(['Citizen'])] },
  { path: 'issues/:id', component: IssueDetailComponent },
  { path: 'officer', component: OfficerQueueComponent, canActivate: [roleGuard(['FieldOfficer'])] },
  { path: 'admin', component: AdminDashboardComponent, canActivate: [roleGuard(['Admin'])] },
  { path: '**', redirectTo: '' }
];
