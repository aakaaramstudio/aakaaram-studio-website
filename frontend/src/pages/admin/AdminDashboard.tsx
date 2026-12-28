import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  Box,
  FileQuestion,
  FolderTree,
  Image as ImageIcon,
  LogOut,
  Mail,
  Settings,
  ShieldCheck,
  ShoppingBag,
  TicketPercent,
  Users,
  ArrowLeft,
} from 'lucide-react';
import { apiFetch, formatINR } from '../../api/client';
import { SEOHead } from '../../components/common/SEOHead';
import { useStore } from '../../context/StoreContext';
import { AdminProductsTab } from './AdminProductsTab';
import { AdminOrdersTab } from './AdminOrdersTab';
import { AdminInquiriesTab } from './AdminInquiriesTab';
import {
  AdminBannersTab,
  AdminCategoriesTab,
  AdminCouponsTab,
  AdminCustomersTab,
  AdminSettingsTab,
  AdminSubscribersTab,
} from './AdminStoreManageTab';

type AdminTab =
  | 'overview'
  | 'products'
  | 'orders'
  | 'inquiries'
  | 'categories'
  | 'coupons'
  | 'customers'
  | 'banners'
  | 'subscribers'
  | 'settings';

export const AdminDashboard: React.FC = () => {
  const { user, login, logout, notify } = useStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<{
    kpis: Record<string, number>;
    recent_orders: any[];
    recent_inquiries: any[];
  } | null>(null);

  const loadOverview = async () => {
    const res = await apiFetch<{ ok: true; kpis: Record<string, number>; recent_orders: any[]; recent_inquiries: any[] }>('/admin/overview');
    setOverview(res);
  };

  useEffect(() => {
    if (user?.role === 'admin') {
      loadOverview().catch(console.error);
    }
  }, [user]);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoggingIn(true);
    try {
      const logged = await login(email, password);
      if (logged.role !== 'admin') {
        notify('This account does not have Administrator access.', 'error');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Login failed.', 'error');
    } finally {
      setLoggingIn(false);
    }
  };

  if (!user || user.role !== 'admin') {
    return (
      <div className="min-h-screen bg-ivory flex items-center justify-center px-4">
        <SEOHead title="Admin Sign In | Aakaaram Studio" />
        <div className="w-full max-w-md studio-card p-8 space-y-6">
          <div className="text-center space-y-3">
            <img src="/assets/aakaaram-logo.png" alt="Aakaaram Studio" className="h-20 w-auto mx-auto object-contain" />
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-burnt">
              <ShieldCheck className="w-4 h-4" /> Studio Admin Portal
            </div>
            <h1 className="font-serif text-3xl font-semibold text-charcoal">Administrator Sign In</h1>
          </div>

          <form onSubmit={handleAdminLogin} className="space-y-4">
            <div>
              <label className="studio-label">Admin Email</label>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="studio-input" placeholder="admin@aakaaramstudio.in" />
            </div>
            <div>
              <label className="studio-label">Password</label>
              <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="studio-input" />
            </div>
            <button type="submit" disabled={loggingIn} className="w-full py-3.5 rounded-xl bg-charcoal hover:bg-burnt text-ivory text-sm font-semibold transition">
              {loggingIn ? 'Authenticating...' : 'Enter Admin Dashboard'}
            </button>
          </form>

          <div className="text-center pt-2">
            <Link to="/" className="text-xs font-semibold text-warmgray hover:text-burnt inline-flex items-center gap-1">
              <ArrowLeft className="w-3.5 h-3.5" /> Return to Storefront
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const navItems: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: 'Overview', icon: BarChart3 },
    { id: 'products', label: 'Products', icon: Box },
    { id: 'orders', label: 'Orders', icon: ShoppingBag },
    { id: 'inquiries', label: 'Custom Quotes', icon: FileQuestion },
    { id: 'categories', label: 'Categories', icon: FolderTree },
    { id: 'coupons', label: 'Coupons', icon: TicketPercent },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'banners', label: 'Banners', icon: ImageIcon },
    { id: 'subscribers', label: 'Inbox & Leads', icon: Mail },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-ivory flex flex-col lg:flex-row">
      <SEOHead title="Admin Dashboard | Aakaaram Studio" />

      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-offwhite border-b lg:border-b-0 lg:border-r border-charcoal/10 p-5 flex flex-col justify-between shrink-0 no-print">
        <div className="space-y-6">
          <div className="flex items-center justify-between lg:block">
            <Link to="/" className="inline-block">
              <img src="/assets/aakaaram-logo.png" alt="Aakaaram Studio" className="h-14 w-auto object-contain" />
            </Link>
            <div className="text-[11px] uppercase tracking-[0.16em] text-burnt font-semibold mt-2">
              Studio Admin
            </div>
          </div>

          <nav className="flex lg:flex-col gap-1.5 overflow-x-auto pb-2 lg:pb-0">
            {navItems.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => setTab(n.id)}
                className={`px-3.5 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-2.5 whitespace-nowrap transition ${
                  tab === n.id
                    ? 'bg-charcoal text-ivory'
                    : 'text-charcoal/80 hover:bg-cream hover:text-charcoal'
                }`}
              >
                <n.icon className="w-4 h-4 shrink-0" />
                {n.label}
              </button>
            ))}
          </nav>
        </div>

        <div className="hidden lg:block pt-6 border-t border-charcoal/10 space-y-2">
          <Link to="/" className="block px-3.5 py-2 rounded-xl text-xs font-semibold text-warmgray hover:bg-cream hover:text-charcoal">
            ← View Live Storefront
          </Link>
          <button
            type="button"
            onClick={logout}
            className="w-full text-left px-3.5 py-2 rounded-xl text-xs font-semibold text-red-700 hover:bg-red-50 inline-flex items-center gap-2"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-5 sm:p-8 lg:p-10 max-w-7xl w-full">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-charcoal capitalize">
              {navItems.find((n) => n.id === tab)?.label}
            </h1>
            <p className="text-xs text-warmgray mt-0.5">Signed in as {user.name} ({user.email})</p>
          </div>
        </div>

        {tab === 'overview' && overview && (
          <div className="space-y-8">
            {overview.kpis.sample_products_count > 0 && (
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex flex-wrap items-center justify-between gap-3 text-sm text-amber-950">
                <span>
                  <strong>{overview.kpis.sample_products_count} sample catalog products</strong> are currently live for store preview. You can replace or delete them anytime from the Products tab.
                </span>
                <button
                  type="button"
                  onClick={() => setTab('products')}
                  className="px-4 py-2 rounded-xl bg-amber-900 text-ivory text-xs font-semibold"
                >
                  Manage Products
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: 'Total Sales', value: formatINR(overview.kpis.total_sales_inr) },
                { label: 'Total Orders', value: overview.kpis.total_orders },
                { label: 'Pending Orders', value: overview.kpis.pending_orders },
                { label: 'In Production', value: overview.kpis.orders_in_production },
                { label: 'Completed Orders', value: overview.kpis.completed_orders },
                { label: 'Total Customers', value: overview.kpis.total_customers },
                { label: 'Total Products', value: overview.kpis.total_products },
                { label: 'Custom Inquiries', value: overview.kpis.customization_inquiries },
              ].map((kpi) => (
                <div key={kpi.label} className="studio-card p-5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-warmgray">{kpi.label}</div>
                  <div className="font-serif text-3xl font-semibold text-charcoal mt-1.5 tabular-nums">{kpi.value}</div>
                </div>
              ))}
            </div>

            <div className="grid lg:grid-cols-2 gap-6">
              <div className="studio-card p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-serif text-2xl font-semibold text-charcoal">Recent Orders</h2>
                  <button type="button" onClick={() => setTab('orders')} className="text-xs font-semibold text-burnt">View All →</button>
                </div>
                {overview.recent_orders.length === 0 ? (
                  <p className="text-sm text-warmgray">No orders placed yet.</p>
                ) : (
                  <div className="divide-y divide-charcoal/10 text-sm">
                    {overview.recent_orders.map((o) => (
                      <div key={o.id} className="py-2.5 flex justify-between">
                        <div>
                          <div className="font-semibold text-charcoal">{o.order_number}</div>
                          <div className="text-xs text-warmgray">{o.customer_name} • {o.order_status.replace(/_/g, ' ')}</div>
                        </div>
                        <div className="font-semibold tabular-nums">{formatINR(o.total_inr)}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="studio-card p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-serif text-2xl font-semibold text-charcoal">Recent Custom Inquiries</h2>
                  <button type="button" onClick={() => setTab('inquiries')} className="text-xs font-semibold text-burnt">View All →</button>
                </div>
                {overview.recent_inquiries.length === 0 ? (
                  <p className="text-sm text-warmgray">No custom requests submitted yet.</p>
                ) : (
                  <div className="divide-y divide-charcoal/10 text-sm">
                    {overview.recent_inquiries.map((inq) => (
                      <div key={inq.id} className="py-2.5 flex justify-between">
                        <div>
                          <div className="font-semibold text-charcoal">{inq.inquiry_number}</div>
                          <div className="text-xs text-warmgray">{inq.name} • {inq.material} (Qty {inq.quantity})</div>
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-cream text-xs font-semibold capitalize self-center">{inq.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {tab === 'products' && <AdminProductsTab onChanged={loadOverview} />}
        {tab === 'orders' && <AdminOrdersTab onChanged={loadOverview} />}
        {tab === 'inquiries' && <AdminInquiriesTab onChanged={loadOverview} />}
        {tab === 'categories' && <AdminCategoriesTab />}
        {tab === 'coupons' && <AdminCouponsTab />}
        {tab === 'customers' && <AdminCustomersTab />}
        {tab === 'banners' && <AdminBannersTab />}
        {tab === 'subscribers' && <AdminSubscribersTab />}
        {tab === 'settings' && <AdminSettingsTab />}
      </main>
    </div>
  );
};
