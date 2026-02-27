import type { User } from '../types/app';

type AuthTokens = {
  accessToken: string;
  refreshToken: string;
};

type ApiConfig = {
  baseUrl: string;
};

export class ApiClient {
  private baseUrl: string;
  private tokens: AuthTokens | null = null;

  constructor(config: ApiConfig) {
    this.baseUrl = config.baseUrl;
  }

  setTokens(tokens: AuthTokens | null) {
    this.tokens = tokens;
  }

  getTokens() {
    return this.tokens;
  }

  private async request<T>(path: string, options: RequestInit = {}, retry = true): Promise<T> {
    const headers = new Headers(options.headers ?? {});
    headers.set('Content-Type', 'application/json');

    if (this.tokens?.accessToken) {
      headers.set('Authorization', `Bearer ${this.tokens.accessToken}`);
    }

    const response = await fetch(`${this.baseUrl}${path}`, {
      ...options,
      headers,
    });

    if (response.status === 401 && retry && this.tokens?.refreshToken) {
      await this.refreshTokens();
      return this.request<T>(path, options, false);
    }

    if (!response.ok) {
      throw new Error(`Request failed: ${response.status}`);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return response.json() as Promise<T>;
  }

  async register(payload: { email: string; phone: string; password: string; roles?: string[] }) {
    return this.request<{ user: User; accessToken: string; refreshToken: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async login(payload: { email: string; password: string }) {
    return this.request<{ user: User; accessToken: string; refreshToken: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async me() {
    return this.request<User>('/me');
  }

  async refreshTokens() {
    if (!this.tokens?.refreshToken) throw new Error('No refresh token');

    const refreshed = await fetch(`${this.baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: this.tokens.refreshToken }),
    });

    if (!refreshed.ok) {
      this.tokens = null;
      throw new Error('Refresh failed');
    }

    const data = (await refreshed.json()) as { accessToken: string; refreshToken: string };
    this.tokens = data;
  }

  async listMeals() {
    return this.request('/meals');
  }

  async postPushToken(payload: { pushToken: string }) {
    // Optional endpoint; fail silently upstream if not implemented server-side.
    return this.request('/users/push-token', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }
}

export const apiClient = new ApiClient({
  baseUrl: 'http://localhost:4000',
});
