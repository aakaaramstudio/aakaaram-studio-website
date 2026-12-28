import React, { useEffect, useState } from 'react';
import { Download, Printer, X } from 'lucide-react';
import { apiFetch, formatINR } from '../../api/client';
import { useStore } from '../../context/StoreContext';
import type { Order, OrderStage } from '../../types';

const STAGES: OrderStage[] = [
  'order_placed',
  'payment_confirmed',
  'processing',
  'printing_in_progress',
  'quality_check',
  'packed',
  'shipped',
  'out_for_delivery',
  'delivered',
  'cancelled',
];

export const AdminOrdersTab: React.FC<{ onChanged?: () => void }> = ({ onChanged }) => {
  const { notify } = useStore();
  const [orders, setOrders] = useState<Order[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState<Order | null>(null);
  const [saving, setSaving] = useState(false);

  const [formState, setFormState] = useState({
    order_status: 'order_placed' as OrderStage,
    payment_status: 'pending',
    tracking_number: '',
    courier_name: '',
    estimated_delivery: '',
    shipping_notes: '',
    status_note: '',
  });

  const load = async () => {
    const params = new URLSearchParams();
    if (statusFilter) params.set('status', statusFilter);
    if (q) params.set('q', q);
    const res = await apiFetch<{ ok: true; orders: Order[] }>(`/admin/orders?${params.toString()}`);
    setOrders(res.orders || []);
  };

  useEffect(() => {
    load().catch(console.error);
  }, [statusFilter, q]);

  const openOrder = (o: Order) => {
    setSelected(o);
    setFormState({
      order_status: o.order_status,
      payment_status: o.payment_status,
      tracking_number: o.tracking_number || '',
      courier_name: o.courier_name || '',
      estimated_delivery: o.estimated_delivery || '',
      shipping_notes: o.shipping_notes || '',
      status_note: '',
    });
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      const res = await apiFetch<{ ok: true; order: Order }>(`/admin/orders/${selected.id}`, {
        method: 'PUT',
        body: JSON.stringify(formState),
      });
      setSelected(res.order);
      notify('Order updated.');
      await load();
      onChanged?.();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-3">
        <input
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search order ID, name, email, or mobile..."
          className="studio-input max-w-sm"
        />
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="studio-input w-auto">
          <option value="">All Statuses</option>
          {STAGES.map((s) => (
            <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
          ))}
        </select>
      </div>

      <div className="studio-card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-cream/60 text-xs uppercase tracking-wider text-warmgray border-b border-charcoal/10">
            <tr>
              <th className="px-4 py-3">Order ID</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Payment</th>
              <th className="px-4 py-3">Order Stage</th>
              <th className="px-4 py-3">Total</th>
              <th className="px-4 py-3 text-right">Manage</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-charcoal/10">
            {orders.map((o) => (
              <tr key={o.id} className="hover:bg-cream/30">
                <td className="px-4 py-3 font-semibold text-charcoal">
                  {o.order_number}
                  <div className="text-[11px] text-warmgray font-normal">{new Date(o.created_at).toLocaleDateString('en-IN')}</div>
                </td>
                <td className="px-4 py-3">
                  <div className="font-medium text-charcoal">{o.customer_name}</div>
                  <div className="text-xs text-warmgray">{o.customer_phone}</div>
                </td>
                <td className="px-4 py-3 text-xs capitalize">
                  <div>{o.payment_method.replace(/_/g, ' ')}</div>
                  <span className="text-bronze font-semibold">{o.payment_status.replace(/_/g, ' ')}</span>
                </td>
                <td className="px-4 py-3">
                  <span className="px-2.5 py-1 rounded-full bg-cream text-xs font-semibold capitalize">
                    {o.order_status.replace(/_/g, ' ')}
                  </span>
                </td>
                <td className="px-4 py-3 font-semibold tabular-nums">{formatINR(o.total_inr)}</td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => openOrder(o)}
                    className="px-3.5 py-1.5 rounded-xl bg-charcoal text-ivory text-xs font-semibold hover:bg-burnt transition"
                  >
                    Inspect & Update
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 bg-charcoal/50 backdrop-blur-xs flex items-start justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-4xl bg-ivory rounded-3xl border border-charcoal/10 shadow-studioLg my-8 overflow-hidden">
            <div className="px-6 py-4 bg-offwhite border-b border-charcoal/10 flex items-center justify-between">
              <div>
                <h3 className="font-serif text-2xl font-semibold text-charcoal">Order #{selected.order_number}</h3>
                <p className="text-xs text-warmgray">{selected.customer_name} • {selected.customer_email} • {selected.customer_phone}</p>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => window.print()} className="px-3 py-1.5 rounded-lg border border-charcoal/15 text-xs font-semibold inline-flex items-center gap-1">
                  <Printer className="w-3.5 h-3.5" /> Print
                </button>
                <button type="button" onClick={() => setSelected(null)} className="p-2 rounded-full hover:bg-cream">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
              <div className="grid sm:grid-cols-2 gap-4 text-sm bg-offwhite p-4 rounded-2xl border border-charcoal/10">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-warmgray mb-1">Shipping Address</div>
                  <div>{selected.shipping_address.address_line1}</div>
                  {selected.shipping_address.address_line2 && <div>{selected.shipping_address.address_line2}</div>}
                  <div>{selected.shipping_address.city}, {selected.shipping_address.state} - {selected.shipping_address.pin_code}</div>
                  {selected.order_notes && <div className="text-xs text-burnt mt-2">Note: {selected.order_notes}</div>}
                </div>
                <div className="sm:text-right tabular-nums space-y-1">
                  <div className="text-xs text-warmgray">Subtotal + Custom: {formatINR(selected.subtotal_inr + selected.customization_total_inr)}</div>
                  {selected.discount_inr > 0 && <div className="text-xs text-emerald-800">Discount: -{formatINR(selected.discount_inr)}</div>}
                  <div className="text-xs text-warmgray">Shipping: {formatINR(selected.shipping_inr)}</div>
                  <div className="text-xl font-semibold text-charcoal">Total: {formatINR(selected.total_inr)}</div>
                  {selected.upi_utr_reference && <div className="text-xs text-burnt">UPI UTR: {selected.upi_utr_reference}</div>}
                </div>
              </div>

              {/* Items + Customizations */}
              <div className="space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-warmgray">Purchased Items & Customizations</h4>
                {selected.items?.map((item) => (
                  <div key={item.id} className="p-4 rounded-2xl bg-offwhite border border-charcoal/10 space-y-2 text-sm">
                    <div className="flex justify-between font-semibold">
                      <span>{item.product_name} ({item.sku}) × {item.quantity}</span>
                      <span className="tabular-nums">{formatINR(item.line_total)}</span>
                    </div>
                    {item.selected_color && <div className="text-xs text-warmgray">Color: {item.selected_color}</div>}
                    {Object.entries(item.customization_snapshot?.customizations || {}).map(([k, c]) => (
                      <div key={k} className="text-xs text-charcoal bg-cream/60 px-3 py-1.5 rounded-lg">
                        <strong>{c.label}:</strong> {Array.isArray(c.value) ? c.value.join(', ') : c.value}
                      </div>
                    ))}
                    {Object.entries(item.customization_snapshot?.uploaded_files || {}).map(([k, f]) => (
                      <div key={k} className="text-xs flex items-center gap-2">
                        <strong>{f.label || 'File'}:</strong>
                        <a href={f.url} target="_blank" rel="noreferrer" className="text-burnt underline inline-flex items-center gap-1">
                          <Download className="w-3.5 h-3.5" /> {f.original_name}
                        </a>
                      </div>
                    ))}
                  </div>
                ))}
              </div>

              {/* Status Update Form */}
              <form onSubmit={handleUpdate} className="p-5 rounded-2xl bg-cream/60 border border-charcoal/10 space-y-4">
                <h4 className="font-serif text-xl font-semibold text-charcoal">Update Production & Shipping</h4>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="studio-label">Order Status Stage</label>
                    <select value={formState.order_status} onChange={(e) => setFormState({ ...formState, order_status: e.target.value as OrderStage })} className="studio-input">
                      {STAGES.map((s) => (
                        <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="studio-label">Payment Status</label>
                    <select value={formState.payment_status} onChange={(e) => setFormState({ ...formState, payment_status: e.target.value })} className="studio-input">
                      {['pending', 'paid', 'awaiting_verification', 'failed', 'refunded'].map((ps) => (
                        <option key={ps} value={ps}>{ps.replace(/_/g, ' ')}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid sm:grid-cols-3 gap-4">
                  <div>
                    <label className="studio-label">Courier Name</label>
                    <input type="text" value={formState.courier_name} onChange={(e) => setFormState({ ...formState, courier_name: e.target.value })} className="studio-input" placeholder="Delhivery / BlueDart" />
                  </div>
                  <div>
                    <label className="studio-label">Tracking Number</label>
                    <input type="text" value={formState.tracking_number} onChange={(e) => setFormState({ ...formState, tracking_number: e.target.value })} className="studio-input" />
                  </div>
                  <div>
                    <label className="studio-label">Estimated Delivery</label>
                    <input type="text" value={formState.estimated_delivery} onChange={(e) => setFormState({ ...formState, estimated_delivery: e.target.value })} className="studio-input" placeholder="e.g. 5 Dec 2026" />
                  </div>
                </div>
                <div>
                  <label className="studio-label">Timeline Log Note (Visible to Customer)</label>
                  <input type="text" value={formState.status_note} onChange={(e) => setFormState({ ...formState, status_note: e.target.value })} className="studio-input" placeholder="Optional update note..." />
                </div>
                <button type="submit" disabled={saving} className="px-6 py-3 rounded-xl bg-burnt hover:bg-burntHover text-ivory text-xs font-semibold">
                  {saving ? 'Updating...' : 'Save Order Update'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
