import type { UploadedFileMeta } from '../types';

const API_BASE = import.meta.env.VITE_API_BASE || '/api';

let memoryCsrfToken = '';

export function setCsrfToken(token: string) {
  if (token) memoryCsrfToken = token;
}

function getCookie(name: string): string {
  const match = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
  return match ? decodeURIComponent(match[1]) : '';
}

export function getCartToken(): string {
  return localStorage.getItem('aakaaram_cart_token') || '';
}

export function saveCartToken(token: string | null | undefined) {
  if (token) {
    localStorage.setItem('aakaaram_cart_token', token);
  }
}

export function clearCartToken() {
  localStorage.removeItem('aakaaram_cart_token');
}

export function formatINR(amount: number | string | null | undefined): string {
  const num = Number(amount ?? 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: num % 1 === 0 ? 0 : 2,
  }).format(num);
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  const cartToken = getCartToken();
  if (cartToken) {
    headers.set('X-Cart-Token', cartToken);
  }

  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const csrf = getCookie('aakaaram_csrf') || memoryCsrfToken;
    if (csrf) {
      headers.set('X-CSRF-Token', csrf);
    }
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  const data = await res.json().catch(() => ({ ok: false, message: 'Unexpected server response.' }));
  if (!res.ok || data.ok === false) {
    throw new Error(data.message || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function uploadFile(
  endpoint: '/uploads/customization' | '/uploads/inquiry' | '/admin/upload',
  file: File,
  extraFields?: Record<string, string>
): Promise<UploadedFileMeta> {
  const formData = new FormData();
  formData.append('file', file);
  if (extraFields) {
    Object.entries(extraFields).forEach(([k, v]) => formData.append(k, v));
  }
  const res = await apiFetch<{ ok: true; file: UploadedFileMeta }>(endpoint, {
    method: 'POST',
    body: formData,
  });
  return res.file;
}

export async function forgotPassword(email: string): Promise<{ ok: true; message: string; dev_reset_token?: string }> {
  return apiFetch('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export async function resetPassword(token: string, password: string): Promise<{ ok: true; message: string }> {
  return apiFetch('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ token, password }),
  });
}

export async function updateProfile(payload: {
  name?: string;
  phone?: string;
  current_password?: string;
  new_password?: string;
}): Promise<{ ok: true; user: import('../types').User; message?: string }> {
  return apiFetch('/auth/profile', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function adminDeleteBanner(id: number): Promise<{ ok: true }> {
  return apiFetch(`/admin/banners/${id}`, { method: 'DELETE' });
}

export async function adminUpdateContactMessage(
  id: number,
  status: 'new' | 'replied' | 'archived'
): Promise<{ ok: true }> {
  return apiFetch(`/admin/contact-messages/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ status }),
  });
}

export async function adminDeleteContactMessage(id: number): Promise<{ ok: true }> {
  return apiFetch(`/admin/contact-messages/${id}`, { method: 'DELETE' });
}

export async function adminDeleteSubscriber(id: number): Promise<{ ok: true }> {
  return apiFetch(`/admin/subscribers/${id}`, { method: 'DELETE' });
}
