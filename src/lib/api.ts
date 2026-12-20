import type { AdminOrder, AdminRedeemCode, BillingCycle, BootstrapPayload, TierId } from '../types/site';
import { staticEngine } from './staticEngine';

const TOKEN_KEY = 'mirage_patron_token';
const ADMIN_PIN_KEY = 'mirage_studio_admin_pin';

// On static-only hosts like GitHub Pages / file://, run cleanly on the standalone client engine
// with zero failing /api/* network requests. On localhost or custom Node+SQLite VPS, use real /api/*.
let useStaticMode =
  typeof window !== 'undefined' &&
  (window.location.hostname.endsWith('.github.io') || window.location.protocol === 'file:');

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore
  }
}

export function getStoredAdminPin(): string | null {
  try {
    return sessionStorage.getItem(ADMIN_PIN_KEY);
  } catch {
    return null;
  }
}

export function setStoredAdminPin(pin: string | null) {
  try {
    if (pin) sessionStorage.setItem(ADMIN_PIN_KEY, pin);
    else sessionStorage.removeItem(ADMIN_PIN_KEY);
  } catch {
    // ignore
  }
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const adminPin = getStoredAdminPin();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (adminPin && !headers['X-Admin-Pin']) {
    headers['X-Admin-Pin'] = adminPin;
  }

  const res = await fetch(url, { ...options, headers });
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error('NO_BACKEND_API');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(data.error || `请求失败 (${res.status})`, res.status);
  }
  return data as T;
}

export const api = {
  bootstrap: async (): Promise<BootstrapPayload> => {
    if (useStaticMode) return staticEngine.bootstrap();
    try {
      return await request<BootstrapPayload>('/api/bootstrap');
    } catch {
      useStaticMode = true;
      return staticEngine.bootstrap();
    }
  },

  register: async (email: string, password: string, name?: string) => {
    if (useStaticMode) return staticEngine.register(email, password, name);
    const res = await request<{
      token: string;
      deviceWarning: string | null;
      bootstrap: BootstrapPayload;
    }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, name }),
    });
    setStoredToken(res.token);
    return res;
  },

  login: async (email: string, password: string) => {
    if (useStaticMode) return staticEngine.login(email, password);
    const res = await request<{
      token: string;
      deviceWarning: string | null;
      bootstrap: BootstrapPayload;
    }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setStoredToken(res.token);
    return res;
  },

  switchDemoPersona: async (tier: TierId) => {
    if (useStaticMode) return staticEngine.switchDemoPersona(tier);
    const res = await request<{ token: string | null; bootstrap: BootstrapPayload }>(
      '/api/auth/demo-persona',
      {
        method: 'POST',
        body: JSON.stringify({ tier }),
      },
    );
    setStoredToken(res.token);
    return res.bootstrap;
  },

  logout: async () => {
    if (useStaticMode) return staticEngine.logout();
    const res = await request<{ ok: boolean; bootstrap: BootstrapPayload }>('/api/auth/logout', {
      method: 'POST',
    });
    setStoredToken(null);
    return res.bootstrap;
  },

  revokeSession: async (sessionId: string) => {
    if (useStaticMode) return staticEngine.revokeSession();
    return request<{ ok: boolean; bootstrap: BootstrapPayload }>('/api/auth/sessions/revoke', {
      method: 'POST',
      body: JSON.stringify({ sessionId }),
    });
  },

  checkout: async (payload: {
    tierId: Exclude<TierId, 'free'>;
    billingCycle: BillingCycle;
    channelId: string;
    paymentMethod: string;
    name?: string;
    email?: string;
    message?: string;
    simulateInstant: boolean;
  }) => {
    if (useStaticMode) return staticEngine.checkout(payload);
    const res = await request<{
      mode: 'redirect' | 'confirmed';
      redirectUrl?: string;
      channelName?: string;
      note?: string;
      token?: string;
      receipt?: {
        orderId: string;
        amountCny: number;
        expiresAt: string;
        provider: string;
        paymentMethod: string;
      };
      bootstrap?: BootstrapPayload;
    }>('/api/membership/checkout', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (res.token) setStoredToken(res.token);
    return res;
  },

  redeemCode: async (payload: { code: string; email?: string; name?: string }) => {
    if (useStaticMode) return staticEngine.redeemCode(payload);
    const res = await request<{
      ok: boolean;
      token: string | null;
      receipt: {
        orderId: string;
        code: string;
        grantType?: 'membership' | 'volume' | 'tickets';
        tierId: Exclude<TierId, 'free'>;
        volumeId?: string;
        volumeLabel?: string;
        ticketCount?: number;
        totalTickets?: number;
        durationDays: number;
        expiresAt: string | null;
      };
      bootstrap: BootstrapPayload;
    }>('/api/membership/redeem', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (res.token) setStoredToken(res.token);
    return res;
  },

  unlockWorkWithTicket: async (workId: string) => {
    if (useStaticMode) return staticEngine.unlockWorkWithTicket(workId);
    return request<{
      ok: boolean;
      alreadyOwned?: boolean;
      remainingTickets: number;
      volumeId: string;
      volumeLabel: string;
      bootstrap: BootstrapPayload;
    }>(`/api/works/${encodeURIComponent(workId)}/unlock-with-ticket`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },

  cancelMembership: async () => {
    if (useStaticMode) return staticEngine.cancelMembership();
    return request<{ ok: boolean; bootstrap: BootstrapPayload }>('/api/membership/cancel', {
      method: 'POST',
    });
  },

  updateProfile: async (payload: { name?: string; patronMessage?: string }) => {
    if (useStaticMode) return staticEngine.updateProfile(payload);
    return request<{ ok: boolean; bootstrap: BootstrapPayload }>('/api/membership/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  sendCoffee: async (payload: { name: string; amount: number; message: string; provider?: string }) => {
    if (useStaticMode) return staticEngine.sendCoffee(payload);
    return request<{
      receipt: { orderId: string; amountCny: number };
      bootstrap: BootstrapPayload;
    }>('/api/coffee', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  likePost: async (postId: string) => {
    if (useStaticMode) return staticEngine.likePost(postId);
    return request<{ likes: number; bootstrap: BootstrapPayload }>(`/api/posts/${postId}/like`, {
      method: 'POST',
    });
  },

  addComment: async (postId: string, text: string, author?: string) => {
    if (useStaticMode) return staticEngine.addComment(postId, text, author);
    return request<{ ok: boolean; bootstrap: BootstrapPayload }>(`/api/posts/${postId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ text, author }),
    });
  },

  votePoll: async (optionId: string) => {
    if (useStaticMode) return staticEngine.votePoll(optionId);
    return request<{ ok: boolean; bootstrap: BootstrapPayload }>('/api/poll/vote', {
      method: 'POST',
      body: JSON.stringify({ optionId }),
    });
  },

  adminVerifyPin: async (pin: string) => {
    if (useStaticMode) return { ok: true, unlocked: true, adminPinRequired: false };
    const cleanPin = pin.trim();
    const res = await request<{ ok: boolean; unlocked: boolean; adminPinRequired: boolean }>(
      '/api/admin/verify',
      {
        method: 'POST',
        headers: { 'X-Admin-Pin': cleanPin },
        body: JSON.stringify({}),
      },
    );
    setStoredAdminPin(cleanPin);
    return res;
  },

  adminOverview: async () => {
    if (useStaticMode) return staticEngine.adminOverview();
    return request<{ codes: AdminRedeemCode[]; orders: AdminOrder[] }>('/api/admin/overview');
  },

  adminUpdateSite: async (payload: Record<string, unknown>) => {
    if (useStaticMode) return staticEngine.adminUpdateSite(payload);
    return request<{ ok: boolean; bootstrap: BootstrapPayload }>('/api/admin/site', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  adminUpdatePaymentConfig: async (payload: {
    channels?: Array<{ id: string; checkoutBaseUrl: string; enabled: boolean }>;
    domesticNotice?: string;
  }) => {
    if (useStaticMode) return staticEngine.adminUpdatePaymentConfig(payload);
    return request<{ ok: boolean; bootstrap: BootstrapPayload }>('/api/admin/payment-config', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  adminGenerateCodes: async (payload: {
    grantType?: 'membership' | 'volume' | 'tickets';
    tierId?: Exclude<TierId, 'free'>;
    volumeId?: string;
    volumeLabel?: string;
    ticketCount?: number;
    durationDays?: number;
    count: number;
    note?: string;
  }) => {
    if (useStaticMode) return staticEngine.adminGenerateCodes(payload);
    return request<{ ok: boolean; created: AdminRedeemCode[] }>('/api/admin/codes/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  adminRevokeCode: async (code: string) => {
    if (useStaticMode) return staticEngine.adminRevokeCode(code);
    return request<{ ok: boolean }>('/api/admin/codes/revoke', {
      method: 'POST',
      body: JSON.stringify({ code }),
    });
  },

  adminCreatePost: async (payload: {
    title: string;
    excerpt?: string;
    body: string;
    minTier: TierId;
    tags?: string[];
  }) => {
    if (useStaticMode) return staticEngine.adminCreatePost(payload);
    return request<{ ok: boolean; bootstrap: BootstrapPayload }>('/api/admin/posts', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  adminCreateWork: async (payload: {
    title: string;
    enTitle?: string;
    series?: string;
    category: 'film' | 'cut' | 'process';
    duration: string;
    aspectRatio: string;
    minTier: TierId;
    volumeId?: string;
    volumeLabel?: string;
    accessMode?: 'free-pilot' | 'monthly-window' | 'early-vault' | 'archive-pack';
    archivePriceCny?: number;
    memberArchivePriceCny?: number;
    summary: string;
    directorNote?: string;
    cover: string;
  }) => {
    if (useStaticMode) return staticEngine.adminCreateWork(payload);
    return request<{ ok: boolean; bootstrap: BootstrapPayload }>('/api/admin/works', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
