import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { API_BASE_URL } from '../models/issue.model';
import { NotificationItem } from '../models/master-data.model';

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${API_BASE_URL}/api/notifications`;

  readonly unreadCount = signal(0);
  readonly items = signal<NotificationItem[]>([]);

  loadNotifications(): Observable<NotificationItem[]> {
    return this.http.get<NotificationItem[]>(this.baseUrl).pipe(
      tap((list) => {
        this.items.set(list);
        this.unreadCount.set(list.filter((n) => !n.isRead).length);
      })
    );
  }

  refreshUnreadCount(): Observable<{ count: number }> {
    return this.http.get<{ count: number }>(`${this.baseUrl}/unread-count`).pipe(
      tap((res) => this.unreadCount.set(res.count))
    );
  }

  markAsRead(id: number): Observable<void> {
    return this.http.patch<void>(`${this.baseUrl}/${id}/read`, {}).pipe(
      tap(() => {
        this.items.update((list) => list.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
        this.unreadCount.set(this.items().filter((n) => !n.isRead).length);
      })
    );
  }

  markAllAsRead(): Observable<{ markedRead: number }> {
    return this.http.post<{ markedRead: number }>(`${this.baseUrl}/read-all`, {}).pipe(
      tap(() => {
        this.items.update((list) => list.map((n) => ({ ...n, isRead: true })));
        this.unreadCount.set(0);
      })
    );
  }

  clearLocal(): void {
    this.items.set([]);
    this.unreadCount.set(0);
  }
}
