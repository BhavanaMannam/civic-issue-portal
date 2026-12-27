import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { CivicIssueDetail, CivicIssueSummary, IssueCategory, Ward } from '../models/portal.models';

@Injectable({ providedIn: 'root' })
export class PortalService {
  private http = inject(HttpClient);
  readonly base = 'http://localhost:5000';

  getWards() { return this.http.get<Ward[]>(`${this.base}/api/wards`); }
  getCategories() { return this.http.get<IssueCategory[]>(`${this.base}/api/categories`); }
  getOfficers() { return this.http.get<any[]>(`${this.base}/api/auth/officers`); }

  getIssues(filters: Record<string, any> = {}) {
    let params = new HttpParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== null && v !== undefined && v !== '') params = params.set(k, v);
    });
    return this.http.get<{ total: number; items: CivicIssueSummary[] }>(`${this.base}/api/issues`, { params });
  }

  getMapMarkers() {
    return this.http.get<any[]>(`${this.base}/api/issues/map`);
  }

  checkDuplicates(wardId: number, categoryId: number) {
    return this.http.get<any[]>(`${this.base}/api/issues/duplicates`, { params: { wardId, categoryId } });
  }

  getIssueById(id: number) {
    return this.http.get<CivicIssueDetail>(`${this.base}/api/issues/${id}`);
  }

  createIssue(formData: FormData) {
    return this.http.post<{ id: number; ticketCode: string }>(`${this.base}/api/issues`, formData);
  }

  toggleVote(id: number) {
    return this.http.post<{ voted: boolean; upvoteCount: number }>(`${this.base}/api/issues/${id}/vote`, {});
  }

  addComment(id: number, commentText: string) {
    return this.http.post(`${this.base}/api/issues/${id}/comments`, { commentText });
  }

  assignIssue(id: number, payload: { priority: string; assignedOfficerId: number; notes?: string }) {
    return this.http.patch(`${this.base}/api/issues/${id}/assign`, payload);
  }

  markDuplicate(id: number, parentIssueId: number, notes?: string) {
    return this.http.patch(`${this.base}/api/issues/${id}/duplicate`, { parentIssueId, notes });
  }

  updateStatus(id: number, formData: FormData) {
    return this.http.patch(`${this.base}/api/issues/${id}/status`, formData);
  }

  submitFeedback(id: number, rating: number, feedbackText?: string) {
    return this.http.post(`${this.base}/api/issues/${id}/feedback`, { rating, feedbackText });
  }

  reopenIssue(id: number, reason: string) {
    return this.http.post(`${this.base}/api/issues/${id}/reopen`, { reason });
  }

  getOfficerQueue() {
    return this.http.get<any[]>(`${this.base}/api/officer/assigned`);
  }

  getNotifications() {
    return this.http.get<any[]>(`${this.base}/api/notifications`);
  }

  markNotificationRead(id: number) {
    return this.http.patch(`${this.base}/api/notifications/${id}/read`, {});
  }

  getAnalytics() {
    return this.http.get<any>(`${this.base}/api/admin/analytics`);
  }

  exportCsv(status?: string, wardId?: number | null) {
    let params = new HttpParams();
    if (status) params = params.set('status', status);
    if (wardId) params = params.set('wardId', wardId);
    return this.http.get(`${this.base}/api/admin/export`, { params, responseType: 'blob' });
  }
}
