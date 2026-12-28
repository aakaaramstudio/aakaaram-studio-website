import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, LogOut, MapPin, Package, Plus, Printer, ShieldCheck, Trash2, Truck, User as UserIcon } from 'lucide-react';
import { apiFetch, formatINR, updateProfile } from '../api/client';
import { SEOHead } from '../components/common/SEOHead';
import { OrderTimeline } from '../components/tracking/OrderTimeline';
import { useStore } from '../context/StoreContext';
import type { CustomInquiry, Order, UserAddress } from '../types';

export const AccountPage: React.FC = () => {
  const { user, login, register, logout, refreshBootstrap, notify } = useStore();
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [tab, setTab] = useState<'orders' | 'inquiries' | 'addresses' | 'profile'>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [inquiries, setInquiries] = useState<CustomInquiry[]>([]);
  const [addresses, setAddresses] = useState<UserAddress[]>([]);

  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [newAddr, setNewAddr] = useState({
    label: 'Home',
    recipient_name: '',
    phone: '',
    address_line1: '',
    address_line2: '',
    city: '',
    state: '',
    pin_code: '',
  });

  useEffect(() => {
    if (!user) return;
    setProfileName(user.name);
    setProfilePhone(user.phone || '');
    Promise.all([
      apiFetch<{ ok: true; orders: Order[] }>('/orders/my'),
      apiFetch<{ ok: true; inquiries: CustomInquiry[] }>('/inquiries/my'),
      apiFetch<{ ok: true; addresses: UserAddress[] }>('/account/addresses'),
    ])
      .then(([o, i, a]) => {
        setOrders(o.orders || []);
        setInquiries(i.inquiries || []);
        setAddresses(a.addresses || []);
      })
      .catch(console.error);
  }, [user]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (authTab === 'login') {
        await login(email, password);
      } else {
        await register({ name, email, phone, password });
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Authentication failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const openOrderDetail = async (orderNumber: string) => {
    try {
      const res = await apiFetch<{ ok: true; order: Order }>(`/orders/${encodeURIComponent(orderNumber)}`);
      setSelectedOrder(res.order);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not load order.', 'error');
    }
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/account/addresses', { method: 'POST', body: JSON.stringify({ ...newAddr, is_default: addresses.length === 0 }) });
      const res = await apiFetch<{ ok: true; addresses: UserAddress[] }>('/account/addresses');
      setAddresses(res.addresses);
      setNewAddr({ label: 'Home', recipient_name: '', phone: '', address_line1: '', address_line2: '', city: '', state: '', pin_code: '' });
      notify('Address saved.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not save address.', 'error');
    }
  };

  const handleDeleteAddress = async (id: number) => {
    await apiFetch(`/account/addresses/${id}`, { method: 'DELETE' });
    setAddresses((prev) => prev.filter((a) => a.id !== id));
    notify('Address removed.', 'info');
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword) {
      if (!currentPassword) {
        notify('Please enter your current password to change password.', 'error');
        return;
      }
      if (newPassword.length < 8) {
        notify('New password must be at least 8 characters.', 'error');
        return;
      }
      if (newPassword !== confirmNewPassword) {
        notify('New passwords do not match.', 'error');
        return;
      }
    }
    setSavingProfile(true);
    try {
      await updateProfile({
        name: profileName,
        phone: profilePhone,
        ...(newPassword ? { current_password: currentPassword, new_password: newPassword } : {}),
      });
      await refreshBootstrap();
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      notify(newPassword ? 'Profile and password updated.' : 'Profile updated.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <SEOHead title="Account Sign In | Aakaaram Studio" canonicalPath="/account" />
        <div className="studio-card p-8 space-y-6">
          <div className="text-center space-y-2">
            <h1 className="font-serif text-4xl font-semibold text-charcoal">
              {authTab === 'login' ? 'Welcome Back' : 'Create Account'}
            </h1>
            <p className="text-xs text-warmgray">Track orders, manage saved addresses, and download invoices.</p>
          </div>

          <div className="grid grid-cols-2 rounded-xl bg-cream p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setAuthTab('login')}
              className={`py-2.5 rounded-lg transition ${authTab === 'login' ? 'bg-offwhite text-charcoal shadow-sm' : 'text-warmgray'}`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setAuthTab('register')}
              className={`py-2.5 rounded-lg transition ${authTab === 'register' ? 'bg-offwhite text-charcoal shadow-sm' : 'text-warmgray'}`}
            >
              Register
            </button>
          </div>

          <form onSubmit={handleAuth} className="space-y-4">
            {authTab === 'register' && (
              <>
                <div>
                  <label className="studio-label">Full Name *</label>
                  <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className="studio-input" />
                </div>
                <div>
                  <label className="studio-label">Mobile Number</label>
                  <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="studio-input" placeholder="+91 98765 43210" />
                </div>
              </>
            )}
            <div>
              <label className="studio-label">Email Address *</label>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="studio-input" />
            </div>
            <div>
              <div className="flex items-center justify-between">
                <label className="studio-label">Password *</label>
                {authTab === 'login' && (
                  <Link to="/forgot-password" className="text-xs font-medium text-burnt hover:underline mb-1">
                    Forgot Password?
                  </Link>
                )}
              </div>
              <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="studio-input" />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-xl bg-burnt hover:bg-burntHover text-ivory text-sm font-semibold transition"
            >
              {submitting ? 'Please wait...' : authTab === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 space-y-8">
      <SEOHead title="My Account | Aakaaram Studio" canonicalPath="/account" />

      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-charcoal/10">
        <div>
          <span className="text-xs font-semibold uppercase tracking-[0.16em] text-burnt">Customer Portal</span>
          <h1 className="font-serif text-4xl font-semibold text-charcoal mt-1">Hello, {user.name}</h1>
          <p className="text-xs text-warmgray">{user.email}</p>
        </div>
        <div className="flex items-center gap-3">
          {user.role === 'admin' && (
            <Link to="/admin" className="px-4 py-2.5 rounded-xl bg-bronze text-ivory text-xs font-semibold inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" /> Open Admin Dashboard
            </Link>
          )}
          <button
            type="button"
            onClick={logout}
            className="px-4 py-2.5 rounded-xl border border-charcoal/20 text-xs font-semibold inline-flex items-center gap-1.5 hover:border-charcoal"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 no-print">
        {[
          { id: 'orders', label: `Orders (${orders.length})`, icon: Package },
          { id: 'inquiries', label: `Custom Quotes (${inquiries.length})`, icon: Printer },
          { id: 'addresses', label: `Addresses (${addresses.length})`, icon: MapPin },
          { id: 'profile', label: 'Profile', icon: UserIcon },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTab(t.id as typeof tab);
              setSelectedOrder(null);
            }}
            className={`px-4 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition ${
              tab === t.id ? 'bg-charcoal text-ivory' : 'bg-offwhite border border-charcoal/15 text-charcoal hover:border-burnt'
            }`}
          >
            <t.icon className="w-4 h-4" /> {t.label}
          </button>
        ))}
      </div>

      {tab === 'orders' && (
        selectedOrder ? (
          <div className="space-y-6">
            <div className="flex items-center justify-between no-print">
              <button type="button" onClick={() => setSelectedOrder(null)} className="text-xs font-semibold text-burnt hover:underline">
                ← Back to Orders
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-xl border border-charcoal/20 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Printer className="w-4 h-4" /> Download / Print Invoice
              </button>
            </div>

            <div className="studio-card p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap justify-between gap-4 border-b border-charcoal/10 pb-4">
                <div>
                  <div className="text-xs text-warmgray">INVOICE • ORDER #{selectedOrder.order_number}</div>
                  <div className="font-serif text-3xl font-semibold text-charcoal mt-1">Aakaaram Studio</div>
                  <div className="text-xs text-warmgray">Ahmedabad, Gujarat • aakaaramstudio@gmail.com</div>
                </div>
                <div className="text-right text-sm tabular-nums">
                  <div className="text-xs text-warmgray">Placed {new Date(selectedOrder.created_at).toLocaleDateString('en-IN')}</div>
                  <div className="text-xl font-semibold text-charcoal mt-1">{formatINR(selectedOrder.total_inr)}</div>
                  <div className="text-xs text-warmgray uppercase">
                    {selectedOrder.payment_method.replace(/_/g, ' ')} • {selectedOrder.payment_status.replace(/_/g, ' ')}
                  </div>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4 text-xs bg-cream/50 rounded-xl p-4">
                <div>
                  <div className="uppercase tracking-wider text-warmgray font-semibold mb-1">Bill / Ship To</div>
                  <div className="font-semibold text-charcoal text-sm">{selectedOrder.customer_name}</div>
                  <div className="text-warmgray">
                    {selectedOrder.shipping_address.address_line1}
                    {selectedOrder.shipping_address.address_line2 ? `, ${selectedOrder.shipping_address.address_line2}` : ''}
                  </div>
                  <div className="text-warmgray">
                    {selectedOrder.shipping_address.city}, {selectedOrder.shipping_address.state} - {selectedOrder.shipping_address.pin_code}, {selectedOrder.shipping_address.country}
                  </div>
                  <div className="text-warmgray mt-1">
                    {selectedOrder.customer_phone} • {selectedOrder.customer_email}
                  </div>
                </div>
                <div className="sm:text-right space-y-1">
                  <div className="uppercase tracking-wider text-warmgray font-semibold mb-1">Order & Dispatch</div>
                  <div className="capitalize font-medium text-charcoal">
                    Status: {selectedOrder.order_status.replace(/_/g, ' ')}
                  </div>
                  {selectedOrder.tracking_number && (
                    <div className="text-burnt font-medium inline-flex items-center gap-1">
                      <Truck className="w-3.5 h-3.5" />
                      {selectedOrder.courier_name ? `${selectedOrder.courier_name} • ` : ''}
                      {selectedOrder.tracking_number}
                    </div>
                  )}
                  {selectedOrder.estimated_delivery && (
                    <div className="text-warmgray">Est. Delivery: {selectedOrder.estimated_delivery}</div>
                  )}
                </div>
              </div>

              <div className="divide-y divide-charcoal/10 text-sm">
                {selectedOrder.items?.map((it) => {
                  const custs = it.customization_snapshot?.customizations || {};
                  const files = it.customization_snapshot?.uploaded_files || {};
                  return (
                    <div key={it.id} className="py-3.5 flex justify-between gap-4">
                      <div className="space-y-1">
                        <div className="font-semibold text-charcoal">{it.product_name} × {it.quantity}</div>
                        <div className="text-xs text-warmgray">
                          SKU: {it.sku}
                          {it.selected_color ? ` • Finish: ${it.selected_color}` : ''}
                        </div>
                        {(Object.keys(custs).length > 0 || Object.keys(files).length > 0) && (
                          <div className="mt-1.5 rounded-lg bg-cream/60 px-3 py-2 text-xs space-y-0.5">
                            {Object.entries(custs).map(([k, c]) => (
                              <div key={k}>
                                <span className="text-warmgray">{c.label}: </span>
                                <span className="font-medium text-charcoal">
                                  {Array.isArray(c.value) ? c.value.join(', ') : c.value}
                                </span>
                              </div>
                            ))}
                            {Object.entries(files).map(([k, f]) => (
                              <div key={k}>
                                <span className="text-warmgray">{f.label || 'Uploaded File'}: </span>
                                <a href={f.url} target="_blank" rel="noreferrer" className="font-medium text-burnt underline">
                                  {f.original_name}
                                </a>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="font-semibold tabular-nums shrink-0">{formatINR(it.line_total)}</div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-4 border-t border-charcoal/10 space-y-1.5 text-sm max-w-xs ml-auto">
                <div className="flex justify-between text-warmgray">
                  <span>Base Subtotal</span>
                  <span className="tabular-nums text-charcoal">{formatINR(selectedOrder.subtotal_inr)}</span>
                </div>
                {selectedOrder.customization_total_inr > 0 && (
                  <div className="flex justify-between text-warmgray">
                    <span>Customization Charges</span>
                    <span className="tabular-nums text-burnt">{formatINR(selectedOrder.customization_total_inr)}</span>
                  </div>
                )}
                {selectedOrder.discount_inr > 0 && (
                  <div className="flex justify-between text-emerald-800">
                    <span>Discount{selectedOrder.coupon_code ? ` (${selectedOrder.coupon_code})` : ''}</span>
                    <span className="tabular-nums">-{formatINR(selectedOrder.discount_inr)}</span>
                  </div>
                )}
                <div className="flex justify-between text-warmgray">
                  <span>Shipping & Handling</span>
                  <span className="tabular-nums text-charcoal">
                    {selectedOrder.shipping_inr === 0 ? 'FREE' : formatINR(selectedOrder.shipping_inr)}
                  </span>
                </div>
                {selectedOrder.tax_inr > 0 && (
                  <div className="flex justify-between text-warmgray text-xs">
                    <span>GST</span>
                    <span className="tabular-nums text-charcoal">{formatINR(selectedOrder.tax_inr)}</span>
                  </div>
                )}
                <div className="flex justify-between font-semibold text-base text-charcoal pt-2 border-t border-charcoal/10">
                  <span>Total</span>
                  <span className="tabular-nums">{formatINR(selectedOrder.total_inr)}</span>
                </div>
              </div>
            </div>

            <div className="no-print">
              <OrderTimeline currentStatus={selectedOrder.order_status} history={selectedOrder.status_history} />
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {orders.length === 0 ? (
              <div className="studio-card p-10 text-center text-sm text-warmgray">
                No orders yet. <Link to="/shop" className="text-burnt font-semibold underline">Start shopping</Link>.
              </div>
            ) : (
              orders.map((o) => (
                <div key={o.id} className="studio-card p-5 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="font-semibold text-charcoal">#{o.order_number}</div>
                    <div className="text-xs text-warmgray mt-0.5">
                      {new Date(o.created_at).toLocaleDateString('en-IN')} • <span className="capitalize text-burnt font-medium">{o.order_status.replace(/_/g, ' ')}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="font-semibold tabular-nums">{formatINR(o.total_inr)}</span>
                    <button
                      type="button"
                      onClick={() => openOrderDetail(o.order_number)}
                      className="px-4 py-2 rounded-xl bg-charcoal text-ivory text-xs font-semibold hover:bg-burnt transition"
                    >
                      Track & Invoice
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )
      )}

      {tab === 'inquiries' && (
        <div className="space-y-3">
          {inquiries.length === 0 ? (
            <div className="studio-card p-10 text-center text-sm text-warmgray">No custom 3D print inquiries yet.</div>
          ) : (
            inquiries.map((inq) => (
              <div key={inq.id} className="studio-card p-5 flex flex-wrap justify-between gap-4">
                <div className="space-y-1.5 max-w-xl">
                  <div className="text-xs font-semibold text-bronze">
                    {inq.inquiry_number} • {inq.material || 'Custom'} (Qty {inq.quantity}) •{' '}
                    {new Date(inq.created_at).toLocaleDateString('en-IN')}
                  </div>
                  <div className="text-sm text-charcoal">{inq.description}</div>
                  <div className="flex flex-wrap gap-3 text-xs text-warmgray">
                    {inq.dimensions && <span>Dimensions: {inq.dimensions}</span>}
                    {inq.color && <span>Color: {inq.color}</span>}
                    {inq.budget_inr && <span>Budget: {inq.budget_inr}</span>}
                  </div>
                  {inq.files && inq.files.length > 0 && (
                    <div className="pt-1 flex flex-wrap gap-2">
                      {inq.files.map((f, idx) => (
                        <a
                          key={idx}
                          href={f.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cream text-xs font-medium text-burnt hover:underline"
                        >
                          <FileText className="w-3.5 h-3.5" /> {f.original_name}
                        </a>
                      ))}
                    </div>
                  )}
                  {inq.admin_notes && <div className="text-xs text-warmgray">Studio Note: {inq.admin_notes}</div>}
                </div>
                <div className="text-right">
                  <span className="inline-block px-3 py-1 rounded-full bg-cream text-xs font-semibold capitalize">{inq.status}</span>
                  {inq.quoted_amount_inr && (
                    <div className="text-base font-semibold text-burnt mt-1 tabular-nums">Quote: {formatINR(inq.quoted_amount_inr)}</div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'addresses' && (
        <div className="grid lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6 space-y-3">
            {addresses.map((a) => (
              <div key={a.id} className="studio-card p-5 flex justify-between gap-4">
                <div className="text-sm">
                  <div className="font-semibold text-charcoal">{a.label} — {a.recipient_name}</div>
                  <div className="text-warmgray mt-1">{a.address_line1}, {a.city}, {a.state} - {a.pin_code}</div>
                  <div className="text-xs text-warmgray mt-1">{a.phone}</div>
                </div>
                <button type="button" onClick={() => handleDeleteAddress(a.id)} className="text-warmgray hover:text-red-700 self-start">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
          <form onSubmit={handleSaveAddress} className="lg:col-span-6 studio-card p-6 space-y-4">
            <h3 className="font-serif text-2xl font-semibold text-charcoal flex items-center gap-2"><Plus className="w-5 h-5 text-burnt" /> Add Delivery Address</h3>
            <div className="grid grid-cols-2 gap-3">
              <input type="text" required placeholder="Label (Home/Studio)" value={newAddr.label} onChange={(e) => setNewAddr({ ...newAddr, label: e.target.value })} className="studio-input" />
              <input type="text" required placeholder="Recipient Name" value={newAddr.recipient_name} onChange={(e) => setNewAddr({ ...newAddr, recipient_name: e.target.value })} className="studio-input" />
            </div>
            <input type="tel" required placeholder="Mobile Number" value={newAddr.phone} onChange={(e) => setNewAddr({ ...newAddr, phone: e.target.value })} className="studio-input" />
            <input type="text" required placeholder="Address Line 1" value={newAddr.address_line1} onChange={(e) => setNewAddr({ ...newAddr, address_line1: e.target.value })} className="studio-input" />
            <div className="grid grid-cols-3 gap-3">
              <input type="text" required placeholder="City" value={newAddr.city} onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })} className="studio-input" />
              <input type="text" required placeholder="State" value={newAddr.state} onChange={(e) => setNewAddr({ ...newAddr, state: e.target.value })} className="studio-input" />
              <input type="text" required placeholder="PIN Code" value={newAddr.pin_code} onChange={(e) => setNewAddr({ ...newAddr, pin_code: e.target.value })} className="studio-input" />
            </div>
            <button type="submit" className="px-6 py-3 rounded-xl bg-burnt text-ivory text-xs font-semibold uppercase tracking-wider">Save Address</button>
          </form>
        </div>
      )}

      {tab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="studio-card p-6 max-w-md space-y-4">
          <div>
            <label className="studio-label">Full Name</label>
            <input type="text" required value={profileName} onChange={(e) => setProfileName(e.target.value)} className="studio-input" />
          </div>
          <div>
            <label className="studio-label">Mobile Number</label>
            <input type="tel" value={profilePhone} onChange={(e) => setProfilePhone(e.target.value)} className="studio-input" />
          </div>

          <div className="pt-4 border-t border-charcoal/10 space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-warmgray">
              Change Password (Optional)
            </div>
            <div>
              <label className="studio-label">Current Password</label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="studio-input"
                placeholder="Required only if changing password"
              />
            </div>
            <div>
              <label className="studio-label">New Password</label>
              <input
                type="password"
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="studio-input"
                placeholder="Minimum 8 characters"
              />
            </div>
            <div>
              <label className="studio-label">Confirm New Password</label>
              <input
                type="password"
                minLength={8}
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                className="studio-input"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="px-6 py-3 rounded-xl bg-charcoal text-ivory text-xs font-semibold uppercase tracking-wider hover:bg-burnt disabled:opacity-50 transition"
          >
            {savingProfile ? 'Saving...' : 'Save Profile'}
          </button>
        </form>
      )}
    </div>
  );
};
