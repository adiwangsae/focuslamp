import { getApiConfig } from './apiClient';
import { isAndroidApp } from '../utils/platformRouting';

export interface AuthTokenPair {
  accessToken: string;
  refreshToken: string;
}

export interface AuthUser {
  id: string;
  accountType: string;
  name: string;
  email: string;
  emailVerified: boolean;
  pendingEmail: string | null;
  roleLabel: string;
  major: string;
  avatarUrl: string;
  joinedAt: string;
  createdAtIso: string;
  onboardingCompleted: boolean;
  welcomeGreetingSeen?: boolean;
  preHomeOnboardingCompleted?: boolean;
  inHomeTutorialCompleted?: boolean;
  preferences: {
    language: 'en' | 'id';
    theme: 'light' | 'dark';
    defaultFocusMinutes: number;
    dailyTargetMinutes: number;
    notificationsEnabled: boolean;
    soundCuesEnabled: boolean;
    studyRemindersEnabled: boolean;
    notificationRetention: '3d' | '1w' | '1m';
    phoneLiftToleranceSeconds: number;
  };
}

interface AuthResponseBody {
  ok?: boolean;
  user?: AuthUser;
  tokens?: AuthTokenPair;
  error?: string;
  code?: string;
}

async function authJson<T = AuthResponseBody>(
  path: string,
  init: RequestInit = {}
): Promise<{ ok: boolean; data?: T; error?: string; code?: string }> {
  const { baseUrl } = getApiConfig();
  if (!baseUrl && isAndroidApp()) {
    return { ok: false, error: 'Remote auth base URL not configured; skipping request.' };
  }
  const url = baseUrl ? `${baseUrl.replace(/\/+$/, '')}${path}` : path;
  try {
    const response = await fetch(url, {
      headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}) },
      ...init,
    });
    let data: T;
    try {
      data = (await response.json()) as T;
    } catch {
      data = {} as T;
    }
    if (!response.ok) {
      return {
        ok: false,
        error: (data as AuthResponseBody).error ?? `HTTP ${response.status}`,
        code: (data as AuthResponseBody).code,
      };
    }
    return { ok: true, data };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network error',
    };
  }
}

export const authApi = {
  async register(
    name: string,
    email: string,
    password: string,
    language: 'en' | 'id'
  ): Promise<{ ok: boolean; user?: AuthUser; tokens?: AuthTokenPair; error?: string; code?: string }> {
    const res = await authJson('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password, language }),
    });
    return {
      ok: res.ok,
      user: res.data?.user,
      tokens: res.data?.tokens,
      error: res.error,
      code: res.code,
    };
  },

  async login(email: string, password: string): Promise<{
    ok: boolean;
    user?: AuthUser;
    tokens?: AuthTokenPair;
    error?: string;
    code?: string;
  }> {
    const res = await authJson('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    return {
      ok: res.ok,
      user: res.data?.user,
      tokens: res.data?.tokens,
      error: res.error,
      code: res.code,
    };
  },

  async me(accessToken: string): Promise<{ ok: boolean; user?: AuthUser; error?: string }> {
    const res = await authJson<{ ok?: boolean; user?: AuthUser; error?: string }>('/api/auth/me', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    return {
      ok: res.ok,
      user: res.data?.user,
      error: res.error,
    };
  },

  async logout(accessToken: string): Promise<{ ok: boolean; error?: string }> {
    const res = await authJson<{ ok?: boolean; error?: string }>('/api/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    return { ok: res.ok, error: res.error };
  },

  async refresh(refreshToken: string): Promise<{
    ok: boolean;
    tokens?: AuthTokenPair;
    error?: string;
  }> {
    const res = await authJson<{ ok?: boolean; tokens?: AuthTokenPair; error?: string }>(
      '/api/auth/refresh',
      {
        method: 'POST',
        body: JSON.stringify({ refreshToken }),
      }
    );
    return { ok: res.ok, tokens: res.data?.tokens, error: res.error };
  },

  async forgotPassword(email: string): Promise<{ ok: boolean; error?: string }> {
    const res = await authJson<{ ok?: boolean; error?: string }>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
    return { ok: res.ok, error: res.error };
  },

  async resetPassword(token: string, newPassword: string): Promise<{
    ok: boolean;
    error?: string;
    code?: string;
  }> {
    const res = await authJson<{ ok?: boolean; error?: string; code?: string }>(
      '/api/auth/reset-password',
      {
        method: 'POST',
        body: JSON.stringify({ token, newPassword }),
      }
    );
    return { ok: res.ok, error: res.error, code: res.code };
  },

  async updateOnboarding(
    accessToken: string,
    patch: {
      onboardingCompleted?: boolean;
      preHomeOnboardingCompleted?: boolean;
      inHomeTutorialCompleted?: boolean;
      welcomeGreetingSeen?: boolean;
    }
  ): Promise<{ ok: boolean; user?: AuthUser; error?: string }> {
    const res = await authJson<{ ok?: boolean; user?: AuthUser; error?: string }>(
      '/api/auth/onboarding',
      {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify(patch),
      }
    );
    return { ok: res.ok, user: res.data?.user, error: res.error };
  },
};
