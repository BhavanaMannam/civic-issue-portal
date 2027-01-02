import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../models/issue.model';
import { AdminAnalytics } from '../models/master-data.model';

@Injectable({ providedIn: 'root' })
export class AnalyticsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${API_BASE_URL}/api/admin/analytics`;

  getAnalytics(): Observable<AdminAnalytics> {
    return this.http.get<AdminAnalytics>(this.baseUrl);
  }

  exportCsv(wardId?: number | null, categoryId?: number | null, status?: string): Observable<Blob> {
    let params = new HttpParams();
    if (wardId) params = params.set('wardId', wardId);
    if (categoryId) params = params.set('categoryId', categoryId);
    if (status) params = params.set('status', status);
    return this.http.get(`${API_BASE_URL}/api/admin/export`, { params, responseType: 'blob' });
  }
}
