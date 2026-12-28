import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Upload } from 'lucide-react';
import { apiFetch, formatINR, uploadFile } from '../../api/client';
import { useStore } from '../../context/StoreContext';
import type { Banner, Category, SiteSettings } from '../../types';

export const AdminCategoriesTab: React.FC = () => {
  const { notify, refreshBootstrap } = useStore();
  const [cats, setCats] = useState<Category[]>([]);
  const [form, setForm] = useState({ id: 0, name: '', slug: '', description: '', image_url: '', sort_order: 0, is_active: true });

  const load = async () => {
    const res = await apiFetch<{ ok: true; categories: Category[] }>('/admin/categories');
    setCats(res.categories || []);
  };
  useEffect(() => { load().catch(console.error); }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.id) {
      await apiFetch(`/admin/categories/${form.id}`, { method: 'PUT', body: JSON.stringify(form) });
    } else {
      await apiFetch('/admin/categories', { method: 'POST', body: JSON.stringify(form) });
    }
    notify('Category saved.');
    setForm({ id: 0, name: '', slug: '', description: '', image_url: '', sort_order: 0, is_active: true });
    await load();
    await refreshBootstrap();
  };

  const handleDelete = async (id: number) => {
    try {
      await apiFetch(`/admin/categories/${id}`, { method: 'DELETE' });
      notify('Category deleted.', 'info');
      await load();
      await refreshBootstrap();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  return (
    <div className="grid lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-7 studio-card divide-y divide-charcoal/10">
        {cats.map((c) => (
          <div key={c.id} className="p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {c.image_url && <img src={c.image_url} alt="" className="w-12 h-12 rounded-xl object-cover bg-cream" />}
              <div>
                <div className="font-semibold text-charcoal">{c.name}</div>
                <div className="text-xs text-warmgray">/{c.slug} • {c.product_count ?? 0} products • Order {c.sort_order}</div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setForm({
                    id: c.id,
                    name: c.name,
                    slug: c.slug,
                    description: c.description || '',
                    image_url: c.image_url || '',
                    sort_order: c.sort_order,
                    is_active: Boolean(c.is_active),
                  })
                }
                className="px-3 py-1.5 rounded-lg border border-charcoal/15 text-xs font-semibold"
              >
                Edit
              </button>
              <button type="button" onClick={() => handleDelete(c.id)} className="p-2 text-red-700">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      <form onSubmit={handleSave} className="lg:col-span-5 studio-card p-6 space-y-4">
        <h3 className="font-serif text-2xl font-semibold text-charcoal">{form.id ? 'Edit Category' : 'Add Category'}</h3>
        <input type="text" required placeholder="Category Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="studio-input" />
        <input type="text" placeholder="URL Slug (auto if blank)" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className="studio-input" />
        <textarea rows={2} placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="studio-input" />
        <div className="flex gap-2 items-center">
          <input type="text" placeholder="Image URL" value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} className="studio-input flex-1" />
          <label className="px-3 py-2.5 rounded-xl bg-cream text-xs font-semibold cursor-pointer inline-flex items-center gap-1">
            <Upload className="w-3.5 h-3.5" />
            <input
              type="file"
              accept=".jpg,.jpeg,.png,.webp"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const meta = await uploadFile('/admin/upload', file, { bucket: 'categories' });
                setForm({ ...form, image_url: meta.url });
              }}
            />
          </label>
        </div>
        <div className="grid grid-cols-2 gap-3 items-center">
          <input type="number" placeholder="Sort Order" value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: Number(e.target.value) })} className="studio-input" />
          <label className="text-xs font-semibold flex items-center gap-2">
            <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} className="accent-burnt" /> Active
          </label>
        </div>
        <button type="submit" className="w-full py-3 rounded-xl bg-burnt text-ivory text-xs font-semibold uppercase tracking-wider">Save Category</button>
      </form>
    </div>
  );
};

export const AdminCouponsTab: React.FC = () => {
  const { notify } = useStore();
  const [coupons, setCoupons] = useState<any[]>([]);
  const [form, setForm] = useState({ code: '', description: '', discount_type: 'percent', discount_value: '10', min_order_inr: '499', max_discount_inr: '300', is_active: true });

  const load = async () => {
    const res = await apiFetch<{ ok: true; coupons: any[] }>('/admin/coupons');
    setCoupons(res.coupons || []);
  };
  useEffect(() => { load().catch(console.error); }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/admin/coupons', { method: 'POST', body: JSON.stringify(form) });
    notify('Coupon created.');
    setForm({ code: '', description: '', discount_type: 'percent', discount_value: '10', min_order_inr: '0', max_discount_inr: '', is_active: true });
    await load();
  };

  return (
    <div className="grid lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-7 studio-card divide-y divide-charcoal/10">
        {coupons.map((c) => (
          <div key={c.id} className="p-4 flex items-center justify-between gap-4">
            <div>
              <div className="font-semibold text-charcoal">{c.code}</div>
              <div className="text-xs text-warmgray">
                {c.discount_type === 'percent' ? `${c.discount_value}% off` : `${formatINR(c.discount_value)} off`} • Min {formatINR(c.min_order_inr)} • Used {c.used_count}x
              </div>
            </div>
            <button
              type="button"
              onClick={async () => {
                await apiFetch(`/admin/coupons/${c.id}`, { method: 'DELETE' });
                notify('Coupon removed.', 'info');
                load();
              }}
              className="text-red-700 p-2"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>

      <form onSubmit={handleSave} className="lg:col-span-5 studio-card p-6 space-y-4">
        <h3 className="font-serif text-2xl font-semibold text-charcoal flex items-center gap-2"><Plus className="w-5 h-5 text-burnt" /> Create Coupon</h3>
        <input type="text" required placeholder="CODE (e.g. FESTIVE15)" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} className="studio-input uppercase" />
        <input type="text" placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="studio-input" />
        <div className="grid grid-cols-2 gap-3">
          <select value={form.discount_type} onChange={(e) => setForm({ ...form, discount_type: e.target.value })} className="studio-input">
            <option value="percent">Percent (%)</option>
            <option value="fixed">Fixed (₹)</option>
          </select>
          <input type="number" required placeholder="Value" value={form.discount_value} onChange={(e) => setForm({ ...form, discount_value: e.target.value })} className="studio-input" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <input type="number" placeholder="Min Order ₹" value={form.min_order_inr} onChange={(e) => setForm({ ...form, min_order_inr: e.target.value })} className="studio-input" />
          <input type="number" placeholder="Max Discount ₹" value={form.max_discount_inr} onChange={(e) => setForm({ ...form, max_discount_inr: e.target.value })} className="studio-input" />
        </div>
        <button type="submit" className="w-full py-3 rounded-xl bg-burnt text-ivory text-xs font-semibold uppercase tracking-wider">Create Coupon</button>
      </form>
    </div>
  );
};

export const AdminCustomersTab: React.FC = () => {
  const { notify } = useStore();
  const [customers, setCustomers] = useState<any[]>([]);
  const load = async () => {
    const res = await apiFetch<{ ok: true; customers: any[] }>('/admin/customers');
    setCustomers(res.customers || []);
  };
  useEffect(() => { load().catch(console.error); }, []);

  return (
    <div className="studio-card overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="bg-cream/60 text-xs uppercase tracking-wider text-warmgray border-b border-charcoal/10">
          <tr>
            <th className="px-4 py-3">Customer</th>
            <th className="px-4 py-3">Phone</th>
            <th className="px-4 py-3">Orders</th>
            <th className="px-4 py-3">Total Spend</th>
            <th className="px-4 py-3 text-right">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-charcoal/10">
          {customers.map((c) => (
            <tr key={c.id}>
              <td className="px-4 py-3">
                <div className="font-semibold text-charcoal">{c.name}</div>
                <div className="text-xs text-warmgray">{c.email}</div>
              </td>
              <td className="px-4 py-3 text-xs">{c.phone || '—'}</td>
              <td className="px-4 py-3 tabular-nums">{c.order_count}</td>
              <td className="px-4 py-3 tabular-nums font-medium">{formatINR(c.total_spent_inr)}</td>
              <td className="px-4 py-3 text-right">
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch(`/admin/customers/${c.id}`, {
                      method: 'PUT',
                      body: JSON.stringify({ is_active: !c.is_active }),
                    });
                    notify('Customer status updated.');
                    load();
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-semibold ${c.is_active ? 'bg-emerald-900/10 text-emerald-900' : 'bg-red-100 text-red-800'}`}
                >
                  {c.is_active ? 'Active' : 'Disabled'}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export const AdminBannersTab: React.FC = () => {
  const { notify, refreshBootstrap } = useStore();
  const [banners, setBanners] = useState<Banner[]>([]);
  const load = async () => {
    const res = await apiFetch<{ ok: true; banners: Banner[] }>('/admin/banners');
    setBanners(res.banners || []);
  };
  useEffect(() => { load().catch(console.error); }, []);

  return (
    <div className="space-y-4">
      {banners.map((b, idx) => (
        <div key={b.id} className="studio-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-burnt">Slot: {b.slot}</span>
            <label className="text-xs font-semibold flex items-center gap-2">
              <input
                type="checkbox"
                checked={Boolean(b.is_active)}
                onChange={(e) => {
                  const next = [...banners];
                  next[idx] = { ...b, is_active: e.target.checked };
                  setBanners(next);
                }}
                className="accent-burnt"
              />
              Active
            </label>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <input
              type="text"
              value={b.title}
              onChange={(e) => {
                const next = [...banners];
                next[idx] = { ...b, title: e.target.value };
                setBanners(next);
              }}
              className="studio-input"
              placeholder="Headline"
            />
            <input
              type="text"
              value={b.subtitle || ''}
              onChange={(e) => {
                const next = [...banners];
                next[idx] = { ...b, subtitle: e.target.value };
                setBanners(next);
              }}
              className="studio-input"
              placeholder="Subtitle"
            />
          </div>
          <textarea
            rows={2}
            value={b.description || ''}
            onChange={(e) => {
              const next = [...banners];
              next[idx] = { ...b, description: e.target.value };
              setBanners(next);
            }}
            className="studio-input"
          />
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={b.image_url || ''}
              onChange={(e) => {
                const next = [...banners];
                next[idx] = { ...b, image_url: e.target.value };
                setBanners(next);
              }}
              className="studio-input flex-1"
              placeholder="Banner Image URL"
            />
            <label className="px-4 py-2.5 rounded-xl bg-cream text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5" /> Upload Image
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const meta = await uploadFile('/admin/upload', file, { bucket: 'banners' });
                  const next = [...banners];
                  next[idx] = { ...b, image_url: meta.url };
                  setBanners(next);
                }}
              />
            </label>
            <button
              type="button"
              onClick={async () => {
                await apiFetch(`/admin/banners/${b.id}`, { method: 'PUT', body: JSON.stringify(b) });
                notify('Banner updated.');
                await refreshBootstrap();
              }}
              className="px-5 py-2.5 rounded-xl bg-charcoal hover:bg-burnt text-ivory text-xs font-semibold transition"
            >
              Save Banner
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};

export const AdminSubscribersTab: React.FC = () => {
  const [subs, setSubs] = useState<any[]>([]);
  const [msgs, setMsgs] = useState<any[]>([]);
  useEffect(() => {
    apiFetch<{ ok: true; subscribers: any[]; contact_messages: any[] }>('/admin/subscribers')
      .then((res) => {
        setSubs(res.subscribers || []);
        setMsgs(res.contact_messages || []);
      })
      .catch(console.error);
  }, []);

  return (
    <div className="grid lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-5 studio-card p-6 space-y-3">
        <h3 className="font-serif text-2xl font-semibold text-charcoal">Newsletter Subscribers ({subs.length})</h3>
        <div className="divide-y divide-charcoal/10 text-sm max-h-96 overflow-y-auto">
          {subs.map((s) => (
            <div key={s.id} className="py-2.5 flex justify-between">
              <span>{s.email}</span>
              <span className="text-xs text-warmgray">{new Date(s.created_at).toLocaleDateString('en-IN')}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="lg:col-span-7 studio-card p-6 space-y-3">
        <h3 className="font-serif text-2xl font-semibold text-charcoal">Contact Form Messages ({msgs.length})</h3>
        <div className="space-y-3 max-h-96 overflow-y-auto">
          {msgs.map((m) => (
            <div key={m.id} className="p-4 rounded-xl bg-ivory border border-charcoal/10 text-sm space-y-1">
              <div className="font-semibold text-charcoal">{m.subject} — {m.name}</div>
              <div className="text-xs text-warmgray">{m.email} • {m.phone}</div>
              <p className="text-xs text-charcoal pt-1">{m.message}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const AdminSettingsTab: React.FC = () => {
  const { notify, refreshBootstrap } = useStore();
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiFetch<{ ok: true; settings: SiteSettings }>('/admin/settings')
      .then((res) => setSettings(res.settings))
      .catch(console.error);
  }, []);

  if (!settings) return <div className="text-sm text-warmgray">Loading settings...</div>;

  const saveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch('/admin/settings', { method: 'PUT', body: JSON.stringify(settings) });
      await refreshBootstrap();
      notify('Studio settings saved.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={saveAll} className="space-y-6">
      <div className="grid lg:grid-cols-2 gap-6">
        {/* General */}
        <div className="studio-card p-6 space-y-4">
          <h3 className="font-serif text-2xl font-semibold text-charcoal">Website & Contact Settings</h3>
          <input type="text" value={settings.general.brand_name} onChange={(e) => setSettings({ ...settings, general: { ...settings.general, brand_name: e.target.value } })} className="studio-input" placeholder="Brand Name" />
          <input type="text" value={settings.general.tagline} onChange={(e) => setSettings({ ...settings, general: { ...settings.general, tagline: e.target.value } })} className="studio-input" placeholder="Tagline" />
          <div className="grid grid-cols-2 gap-3">
            <input type="email" value={settings.general.email} onChange={(e) => setSettings({ ...settings, general: { ...settings.general, email: e.target.value } })} className="studio-input" placeholder="Email" />
            <input type="text" value={settings.general.phone} onChange={(e) => setSettings({ ...settings, general: { ...settings.general, phone: e.target.value } })} className="studio-input" placeholder="Phone" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input type="text" value={settings.general.whatsapp} onChange={(e) => setSettings({ ...settings, general: { ...settings.general, whatsapp: e.target.value } })} className="studio-input" placeholder="WhatsApp Digits" />
            <input type="text" value={settings.general.location} onChange={(e) => setSettings({ ...settings, general: { ...settings.general, location: e.target.value } })} className="studio-input" placeholder="Location" />
          </div>
        </div>

        {/* Shipping & Tax */}
        <div className="studio-card p-6 space-y-4">
          <h3 className="font-serif text-2xl font-semibold text-charcoal">Shipping & Tax (GST)</h3>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="studio-label">Flat Shipping (INR)</label>
              <input type="number" value={settings.shipping.flat_rate_inr} onChange={(e) => setSettings({ ...settings, shipping: { ...settings.shipping, flat_rate_inr: Number(e.target.value) } })} className="studio-input" />
            </div>
            <div>
              <label className="studio-label">Free Shipping Above (INR)</label>
              <input type="number" value={settings.shipping.free_shipping_threshold_inr} onChange={(e) => setSettings({ ...settings, shipping: { ...settings.shipping, free_shipping_threshold_inr: Number(e.target.value) } })} className="studio-input" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 items-center">
            <div>
              <label className="studio-label">GST Rate (%)</label>
              <input type="number" value={settings.tax.gst_rate_percent} onChange={(e) => setSettings({ ...settings, tax: { ...settings.tax, gst_rate_percent: Number(e.target.value) } })} className="studio-input" />
            </div>
            <label className="text-xs font-semibold flex items-center gap-2 pt-5">
              <input type="checkbox" checked={settings.tax.prices_include_gst} onChange={(e) => setSettings({ ...settings, tax: { ...settings.tax, prices_include_gst: e.target.checked } })} className="accent-burnt" />
              Prices Include GST
            </label>
          </div>
          <input type="text" value={settings.tax.gstin || ''} onChange={(e) => setSettings({ ...settings, tax: { ...settings.tax, gstin: e.target.value } })} className="studio-input" placeholder="GSTIN (Optional)" />
        </div>

        {/* Payment Settings */}
        <div className="studio-card p-6 space-y-4">
          <h3 className="font-serif text-2xl font-semibold text-charcoal">Payment Settings</h3>
          <div className="space-y-2.5 text-sm">
            <label className="flex items-center gap-2.5 font-medium">
              <input type="checkbox" checked={settings.payment.cod_enabled} onChange={(e) => setSettings({ ...settings, payment: { ...settings.payment, cod_enabled: e.target.checked } })} className="accent-burnt" />
              Enable Cash on Delivery (COD)
            </label>
            <label className="flex items-center gap-2.5 font-medium">
              <input type="checkbox" checked={settings.payment.order_request_enabled} onChange={(e) => setSettings({ ...settings, payment: { ...settings.payment, order_request_enabled: e.target.checked } })} className="accent-burnt" />
              Enable Direct Studio Order Confirmation
            </label>
            <label className="flex items-center gap-2.5 font-medium">
              <input type="checkbox" checked={settings.payment.manual_upi_enabled} onChange={(e) => setSettings({ ...settings, payment: { ...settings.payment, manual_upi_enabled: e.target.checked } })} className="accent-burnt" />
              Enable Manual UPI Transfer
            </label>
            <input type="text" value={settings.payment.manual_upi_id || ''} onChange={(e) => setSettings({ ...settings, payment: { ...settings.payment, manual_upi_id: e.target.value } })} className="studio-input" placeholder="Manual UPI ID (e.g. aakaaram@okaxis)" />
            <label className="flex items-center gap-2.5 font-medium pt-2">
              <input type="checkbox" checked={settings.payment.razorpay_enabled} onChange={(e) => setSettings({ ...settings, payment: { ...settings.payment, razorpay_enabled: e.target.checked } })} className="accent-burnt" />
              Enable Razorpay Gateway (Configure keys in server secrets.php)
            </label>
          </div>
        </div>

        {/* SEO */}
        <div className="studio-card p-6 space-y-4">
          <h3 className="font-serif text-2xl font-semibold text-charcoal">SEO & Analytics</h3>
          <input type="text" value={settings.seo.site_title} onChange={(e) => setSettings({ ...settings, seo: { ...settings.seo, site_title: e.target.value } })} className="studio-input" placeholder="Default Site Title" />
          <textarea rows={2} value={settings.seo.meta_description} onChange={(e) => setSettings({ ...settings, seo: { ...settings.seo, meta_description: e.target.value } })} className="studio-input" placeholder="Default Meta Description" />
          <input type="text" value={settings.seo.google_analytics_id || ''} onChange={(e) => setSettings({ ...settings, seo: { ...settings.seo, google_analytics_id: e.target.value } })} className="studio-input" placeholder="Google Analytics Measurement ID (G-XXXX)" />
        </div>
      </div>

      <button type="submit" disabled={saving} className="px-8 py-3.5 rounded-xl bg-burnt hover:bg-burntHover text-ivory text-sm font-semibold transition">
        {saving ? 'Saving Settings...' : 'Save All Studio Settings'}
      </button>
    </form>
  );
};
