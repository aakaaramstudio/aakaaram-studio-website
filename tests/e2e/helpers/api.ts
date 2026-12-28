import { request, type APIRequestContext, type APIResponse } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { ADMIN_EMAIL, ADMIN_PASSWORD } from './db';

export interface RegisterCustomerPayload {
  name: string;
  email: string;
  password: string;
  phone?: string;
}

export interface AddToCartPayload {
  product_id: number;
  qty?: number;
  selected_options?: Record<string, unknown>;
  uploaded_files?: Record<string, unknown>;
}

export class E2EApiClient {
  public readonly context: APIRequestContext;
  private csrfToken = '';
  private cartToken = '';

  private constructor(context: APIRequestContext) {
    this.context = context;
  }

  static async create(baseURL?: string): Promise<E2EApiClient> {
    const resolvedBase =
      baseURL || process.env.E2E_BASE_URL || `http://127.0.0.1:${process.env.E2E_WEB_PORT || '14173'}`;
    const ctx = await request.newContext({ baseURL: resolvedBase });
    const client = new E2EApiClient(ctx);
    await client.bootstrap();
    return client;
  }

  async dispose(): Promise<void> {
    await this.context.dispose();
  }

  private async syncCookies(): Promise<void> {
    const state = await this.context.storageState();
    for (const cookie of state.cookies) {
      if (cookie.name === 'aakaaram_csrf' && cookie.value) {
        this.csrfToken = decodeURIComponent(cookie.value);
      }
      if (cookie.name === 'aakaaram_cart' && cookie.value) {
        this.cartToken = decodeURIComponent(cookie.value);
      }
    }
  }

  private buildHeaders(extra?: Record<string, string>, mutating = false): Record<string, string> {
    const headers: Record<string, string> = { ...(extra || {}) };
    if (mutating && this.csrfToken) {
      headers['X-CSRF-Token'] = this.csrfToken;
    }
    if (this.cartToken) {
      headers['X-Cart-Token'] = this.cartToken;
    }
    return headers;
  }

  async getCsrfToken(): Promise<string> {
    await this.syncCookies();
    if (!this.csrfToken) {
      await this.bootstrap();
    }
    return this.csrfToken;
  }

  getCartToken(): string {
    return this.cartToken;
  }

  async bootstrap(): Promise<Record<string, unknown>> {
    const res = await this.context.get('/api/bootstrap', {
      headers: this.buildHeaders(undefined, false),
    });
    await this.syncCookies();
    const json = (await res.json()) as Record<string, unknown>;
    if (typeof json.csrf_token === 'string' && json.csrf_token) {
      this.csrfToken = json.csrf_token;
    }
    const cart = json.cart as Record<string, unknown> | undefined;
    if (cart && typeof cart.cart_token === 'string' && cart.cart_token) {
      this.cartToken = cart.cart_token;
    }
    return json;
  }

  async get(endpoint: string, headers?: Record<string, string>): Promise<APIResponse> {
    await this.syncCookies();
    return this.context.get(endpoint, {
      headers: this.buildHeaders(headers, false),
    });
  }

  async post(endpoint: string, data?: unknown, headers?: Record<string, string>): Promise<APIResponse> {
    await this.syncCookies();
    return this.context.post(endpoint, {
      data,
      headers: this.buildHeaders(headers, true),
    });
  }

  async put(endpoint: string, data?: unknown, headers?: Record<string, string>): Promise<APIResponse> {
    await this.syncCookies();
    return this.context.put(endpoint, {
      data,
      headers: this.buildHeaders(headers, true),
    });
  }

  async patch(endpoint: string, data?: unknown, headers?: Record<string, string>): Promise<APIResponse> {
    await this.syncCookies();
    return this.context.patch(endpoint, {
      data,
      headers: this.buildHeaders(headers, true),
    });
  }

  async delete(endpoint: string, headers?: Record<string, string>): Promise<APIResponse> {
    await this.syncCookies();
    return this.context.delete(endpoint, {
      headers: this.buildHeaders(headers, true),
    });
  }

  async registerCustomer(payload: RegisterCustomerPayload): Promise<APIResponse> {
    const res = await this.post('/api/auth/register', payload);
    await this.syncCookies();
    return res;
  }

  async login(email: string, password: string): Promise<APIResponse> {
    const res = await this.post('/api/auth/login', { email, password });
    await this.syncCookies();
    return res;
  }

  async loginAdmin(): Promise<APIResponse> {
    return this.login(ADMIN_EMAIL, ADMIN_PASSWORD);
  }

  async me(): Promise<APIResponse> {
    return this.get('/api/auth/me');
  }

  async logout(): Promise<APIResponse> {
    const res = await this.post('/api/auth/logout');
    this.cartToken = '';
    await this.syncCookies();
    return res;
  }

  async getCart(paymentMethod = 'cod'): Promise<APIResponse> {
    const res = await this.get(`/api/cart?payment_method=${encodeURIComponent(paymentMethod)}`);
    await this.syncCookies();
    if (res.ok()) {
      const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
      const cart = data?.cart as Record<string, unknown> | undefined;
      if (cart && typeof cart.cart_token === 'string' && cart.cart_token) {
        this.cartToken = cart.cart_token;
      }
    }
    return res;
  }

  async addToCart(payload: AddToCartPayload): Promise<APIResponse> {
    const res = await this.post('/api/cart/items', {
      qty: 1,
      selected_options: {},
      uploaded_files: {},
      ...payload,
    });
    await this.syncCookies();
    if (res.ok()) {
      const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
      const cart = data?.cart as Record<string, unknown> | undefined;
      if (cart && typeof cart.cart_token === 'string' && cart.cart_token) {
        this.cartToken = cart.cart_token;
      }
    }
    return res;
  }

  async uploadFile(
    endpoint: '/api/uploads/customization' | '/api/uploads/inquiry' | '/api/admin/upload',
    filePath: string,
    mimeType: string
  ): Promise<APIResponse> {
    await this.syncCookies();
    const buffer = fs.readFileSync(filePath);
    const name = path.basename(filePath);
    return this.context.post(endpoint, {
      headers: this.buildHeaders(undefined, true),
      multipart: {
        file: {
          name,
          mimeType,
          buffer,
        },
      },
    });
  }
}
