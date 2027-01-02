import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  API_BASE_URL,
  DuplicateCandidate,
  DuplicateCheckRequest,
  FeedbackItem,
  IssueComment,
  IssueDetail,
  IssueFilterParams,
  IssueMapMarker,
  IssueSummary,
  PagedResult,
  VoteToggleResponse
} from '../models/issue.model';

@Injectable({ providedIn: 'root' })
export class IssueService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${API_BASE_URL}/api`;

  getIssues(filters: IssueFilterParams = {}): Observable<PagedResult<IssueSummary>> {
    let params = new HttpParams();
    if (filters.search) params = params.set('search', filters.search);
    if (filters.wardId) params = params.set('wardId', filters.wardId);
    if (filters.categoryId) params = params.set('categoryId', filters.categoryId);
    if (filters.status) params = params.set('status', filters.status);
    if (filters.priority) params = params.set('priority', filters.priority);
    if (filters.overdueOnly) params = params.set('overdueOnly', 'true');
    if (filters.sortBy) params = params.set('sortBy', filters.sortBy);
    if (filters.page) params = params.set('page', filters.page);
    if (filters.pageSize) params = params.set('pageSize', filters.pageSize);
    return this.http.get<PagedResult<IssueSummary>>(`${this.baseUrl}/issues`, { params });
  }

  getMapMarkers(filters: { wardId?: number | null; categoryId?: number | null; status?: string; overdueOnly?: boolean } = {}): Observable<IssueMapMarker[]> {
    let params = new HttpParams();
    if (filters.wardId) params = params.set('wardId', filters.wardId);
    if (filters.categoryId) params = params.set('categoryId', filters.categoryId);
    if (filters.status) params = params.set('status', filters.status);
    if (filters.overdueOnly) params = params.set('overdueOnly', 'true');
    return this.http.get<IssueMapMarker[]>(`${this.baseUrl}/issues/map`, { params });
  }

  getMyIssues(status?: string): Observable<IssueSummary[]> {
    let params = new HttpParams();
    if (status) params = params.set('status', status);
    return this.http.get<IssueSummary[]>(`${this.baseUrl}/issues/mine`, { params });
  }

  getIssueById(id: number): Observable<IssueDetail> {
    return this.http.get<IssueDetail>(`${this.baseUrl}/issues/${id}`);
  }

  checkDuplicates(payload: DuplicateCheckRequest): Observable<DuplicateCandidate[]> {
    return this.http.post<DuplicateCandidate[]>(`${this.baseUrl}/issues/check-duplicates`, payload);
  }

  createIssue(formData: FormData): Observable<IssueSummary> {
    return this.http.post<IssueSummary>(`${this.baseUrl}/issues`, formData);
  }

  toggleUpvote(issueId: number): Observable<VoteToggleResponse> {
    return this.http.post<VoteToggleResponse>(`${this.baseUrl}/issues/${issueId}/vote`, {});
  }

  addComment(issueId: number, content: string, isInternalNote = false): Observable<IssueComment> {
    return this.http.post<IssueComment>(`${this.baseUrl}/issues/${issueId}/comments`, {
      content,
      isInternalNote
    });
  }

  citizenStatusUpdate(issueId: number, newStatus: string, notes?: string): Observable<IssueSummary> {
    return this.http.patch<IssueSummary>(`${this.baseUrl}/issues/${issueId}/citizen-status`, {
      newStatus,
      notes
    });
  }

  reopenIssue(issueId: number, reason: string): Observable<IssueSummary> {
    return this.http.post<IssueSummary>(`${this.baseUrl}/issues/${issueId}/reopen`, { reason });
  }

  submitFeedback(issueId: number, stars: number, feedbackText?: string): Observable<FeedbackItem> {
    return this.http.post<FeedbackItem>(`${this.baseUrl}/issues/${issueId}/feedback`, {
      stars,
      feedbackText
    });
  }

  getOfficerQueue(status?: string, assignedToMeOnly = true, overdueOnly = false): Observable<IssueSummary[]> {
    let params = new HttpParams()
      .set('assignedToMeOnly', String(assignedToMeOnly))
      .set('overdueOnly', String(overdueOnly));
    if (status) params = params.set('status', status);
    return this.http.get<IssueSummary[]>(`${this.baseUrl}/officer/assigned`, { params });
  }

  assignOfficer(issueId: number, officerId: number, priority?: string, notes?: string): Observable<IssueSummary> {
    return this.http.patch<IssueSummary>(`${this.baseUrl}/issues/${issueId}/assign`, {
      officerId,
      priority,
      notes
    });
  }

  updateOfficerStatus(issueId: number, formData: FormData): Observable<IssueSummary> {
    return this.http.patch<IssueSummary>(`${this.baseUrl}/issues/${issueId}/status`, formData);
  }

  linkDuplicate(issueId: number, parentIssueId: number, notes?: string): Observable<IssueSummary> {
    return this.http.patch<IssueSummary>(`${this.baseUrl}/issues/${issueId}/duplicate`, {
      parentIssueId,
      notes
    });
  }
}
