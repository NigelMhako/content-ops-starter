import type { AdminUser, AuditLog, CookDetail, CookListItem } from './types';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:4000';

type Tokens = { accessToken: string; refreshToken: string };

export class AdminApi {
  private tokens: Tokens | null = null;

  setTokens(tokens: Tokens | null) {
    this.tokens = tokens;
  }

  private async request<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
    const headers = new Headers(init.headers ?? {});
    headers.set('Content-Type', 'application/json');
    if (this.tokens?.accessToken) {
      headers.set('Authorization', `Bearer ${this.tokens.accessToken}`);
    }

    const response = await fetch(`${API_BASE}${path}`, { ...init, headers });

    if (response.status === 401 && retry && this.tokens?.refreshToken) {
      await this.refresh();
      return this.request<T>(path, init, false);
    }

    if (!response.ok) {
      throw new Error(`Request failed (${response.status})`);
    }

    if (response.status === 204) return undefined as T;
    return response.json() as Promise<T>;
  }

  async login(email: string, password: string) {
    const data = await this.request<{ user: AdminUser; accessToken: string; refreshToken: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    this.setTokens({ accessToken: data.accessToken, refreshToken: data.refreshToken });
    return data.user;
  }

  async refresh() {
    if (!this.tokens?.refreshToken) throw new Error('Missing refresh token');
    const response = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: this.tokens.refreshToken }),
    });
    if (!response.ok) throw new Error('Refresh failed');
    this.tokens = (await response.json()) as Tokens;
  }

  getPendingCooks() {
    return this.request<CookListItem[]>('/admin/cooks?status=PENDING');
  }

  getCookDetail(id: string) {
    return this.request<CookDetail>(`/admin/cooks/${id}`);
  }

  approveCook(id: string) {
    return this.request(`/admin/cooks/${id}/approve`, { method: 'POST' });
  }

  rejectCook(id: string, reason: string) {
    return this.request(`/admin/cooks/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  }

  getAuditLogs(filters: { entityType?: string; actorUserId?: string; dateFrom?: string; dateTo?: string }) {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v) params.set(k, v);
    });
    return this.request<AuditLog[]>(`/admin/audit-logs?${params.toString()}`);
  }
}

export const adminApi = new AdminApi();
