import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../models/issue.model';
import {
  CreateCategoryRequest,
  CreateWardRequest,
  IssueCategory,
  UpdateCategoryRequest,
  Ward
} from '../models/master-data.model';

@Injectable({ providedIn: 'root' })
export class MasterDataService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${API_BASE_URL}/api`;

  getWards(includeInactive = false): Observable<Ward[]> {
    const params = includeInactive ? new HttpParams().set('includeInactive', 'true') : undefined;
    return this.http.get<Ward[]>(`${this.baseUrl}/wards`, { params });
  }

  createWard(payload: CreateWardRequest): Observable<Ward> {
    return this.http.post<Ward>(`${this.baseUrl}/wards`, payload);
  }

  toggleWardActive(id: number): Observable<{ id: number; isActive: boolean }> {
    return this.http.delete<{ id: number; isActive: boolean }>(`${this.baseUrl}/wards/${id}`);
  }

  getCategories(includeInactive = false): Observable<IssueCategory[]> {
    const params = includeInactive ? new HttpParams().set('includeInactive', 'true') : undefined;
    return this.http.get<IssueCategory[]>(`${this.baseUrl}/categories`, { params });
  }

  createCategory(payload: CreateCategoryRequest): Observable<IssueCategory> {
    return this.http.post<IssueCategory>(`${this.baseUrl}/categories`, payload);
  }

  updateCategory(id: number, payload: UpdateCategoryRequest): Observable<IssueCategory> {
    return this.http.put<IssueCategory>(`${this.baseUrl}/categories/${id}`, payload);
  }
}
