import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch, clearCartToken, saveCartToken, setCsrfToken } from '../api/client';
import type { Banner, CartPayload, Category, SiteSettings, User } from '../types';

interface Toast {
  id: number;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface BootstrapResponse {
  ok: boolean;
  csrf_token: string;
  user: User | null;
  categories: Category[];
  banners: Banner[];
  settings: SiteSettings;
  cart: CartPayload;
}

interface StoreContextValue {
  loading: boolean;
  user: User | null;
  categories: Category[];
  banners: Banner[];
  settings: SiteSettings | null;
  cart: CartPayload;
  cartDrawerOpen: boolean;
  setCartDrawerOpen: (open: boolean) => void;
  refreshBootstrap: () => Promise<void>;
  refreshCart: (paymentMethod?: string) => Promise<void>;
  addToCart: (payload: {
    product_id: number;
    quantity?: number;
    selected_color?: string | null;
    customizations?: Record<string, unknown>;
    uploaded_files?: Record<string, unknown>;
  }) => Promise<void>;
  updateCartItem: (itemId: number, payload: { quantity?: number; customizations?: Record<string, unknown>; uploaded_files?: Record<string, unknown>; selected_color?: string | null }) => Promise<void>;
  removeCartItem: (itemId: number) => Promise<void>;
  applyCoupon: (code: string) => Promise<void>;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: { name: string; email: string; phone?: string; password: string }) => Promise<User>;
  logout: () => Promise<void>;
  notify: (message: string, type?: Toast['type']) => void;
}

const emptyCart: CartPayload = {
  cart_token: null,
  items: [],
  summary: {
    item_count: 0,
    subtotal_inr: 0,
    customization_total_inr: 0,
    merchandise_total_inr: 0,
    discount_inr: 0,
    applied_coupon: null,
    shipping_inr: 0,
    free_shipping_threshold_inr: 999,
    tax_inr: 0,
    prices_include_gst: true,
    gst_rate_percent: 18,
    total_inr: 0,
  },
};

const StoreContext = createContext<StoreContextValue | null>(null);

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [cart, setCart] = useState<CartPayload>(emptyCart);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const notify = useCallback((message: string, type: Toast['type'] = 'success') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const refreshBootstrap = useCallback(async () => {
    try {
      const data = await apiFetch<BootstrapResponse>('/bootstrap');
      setCsrfToken(data.csrf_token);
      setUser(data.user);
      setCategories(data.categories || []);
      setBanners(data.banners || []);
      setSettings(data.settings || null);
      if (data.cart) {
        setCart(data.cart);
        saveCartToken(data.cart.cart_token);
      }
    } catch (err) {
      console.error('Bootstrap error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshBootstrap();
  }, [refreshBootstrap]);

  const refreshCart = useCallback(async (paymentMethod = 'cod') => {
    const data = await apiFetch<{ ok: true } & CartPayload>(`/cart?payment_method=${encodeURIComponent(paymentMethod)}`);
    setCart({ cart_token: data.cart_token, items: data.items, summary: data.summary });
    saveCartToken(data.cart_token);
  }, []);

  const addToCart = useCallback(async (payload: {
    product_id: number;
    quantity?: number;
    selected_color?: string | null;
    customizations?: Record<string, unknown>;
    uploaded_files?: Record<string, unknown>;
  }) => {
    const data = await apiFetch<{ ok: true } & CartPayload>('/cart/items', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setCart({ cart_token: data.cart_token, items: data.items, summary: data.summary });
    saveCartToken(data.cart_token);
    setCartDrawerOpen(true);
    notify('Added to your studio bag.');
  }, [notify]);

  const updateCartItem = useCallback(async (itemId: number, payload: {
    quantity?: number;
    customizations?: Record<string, unknown>;
    uploaded_files?: Record<string, unknown>;
    selected_color?: string | null;
  }) => {
    const data = await apiFetch<{ ok: true } & CartPayload>(`/cart/items/${itemId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    setCart({ cart_token: data.cart_token, items: data.items, summary: data.summary });
    saveCartToken(data.cart_token);
  }, []);

  const removeCartItem = useCallback(async (itemId: number) => {
    const data = await apiFetch<{ ok: true } & CartPayload>(`/cart/items/${itemId}`, {
      method: 'DELETE',
    });
    setCart({ cart_token: data.cart_token, items: data.items, summary: data.summary });
    saveCartToken(data.cart_token);
    notify('Item removed from bag.', 'info');
  }, [notify]);

  const applyCoupon = useCallback(async (code: string) => {
    const data = await apiFetch<{ ok: true } & CartPayload>('/cart/coupon', {
      method: 'POST',
      body: JSON.stringify({ code }),
    });
    setCart({ cart_token: data.cart_token, items: data.items, summary: data.summary });
    notify(code ? `Coupon ${code.toUpperCase()} applied.` : 'Coupon removed.', 'success');
  }, [notify]);

  const login = useCallback(async (email: string, password: string) => {
    const data = await apiFetch<{ ok: true; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setUser(data.user);
    await refreshCart();
    notify(`Welcome back, ${data.user.name}.`);
    return data.user;
  }, [notify, refreshCart]);

  const register = useCallback(async (payload: { name: string; email: string; phone?: string; password: string }) => {
    const data = await apiFetch<{ ok: true; user: User }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setUser(data.user);
    await refreshCart();
    notify('Account created! Welcome to Aakaaram Studio.');
    return data.user;
  }, [notify, refreshCart]);

  const logout = useCallback(async () => {
    await apiFetch('/auth/logout', { method: 'POST' });
    clearCartToken();
    setUser(null);
    setCart(emptyCart);
    await refreshBootstrap();
    notify('Signed out.', 'info');
  }, [notify, refreshBootstrap]);

  return (
    <StoreContext.Provider
      value={{
        loading,
        user,
        categories,
        banners,
        settings,
        cart,
        cartDrawerOpen,
        setCartDrawerOpen,
        refreshBootstrap,
        refreshCart,
        addToCart,
        updateCartItem,
        removeCartItem,
        applyCoupon,
        login,
        register,
        logout,
        notify,
      }}
    >
      {children}
      {/* Toast Stack */}
      <div className="fixed bottom-24 right-4 sm:right-6 z-50 flex flex-col gap-2 max-w-sm pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto px-4 py-3 rounded-xl shadow-studioLg border text-sm font-medium backdrop-blur-md animate-fade-up ${
              t.type === 'error'
                ? 'bg-red-50/95 border-red-200 text-red-900'
                : t.type === 'info'
                ? 'bg-offwhite/95 border-charcoal/15 text-charcoal'
                : 'bg-charcoal text-ivory border-charcoal'
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>
    </StoreContext.Provider>
  );
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
