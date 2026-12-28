import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MapPin, Search, Truck } from 'lucide-react';
import { apiFetch, formatINR } from '../api/client';
import { SEOHead } from '../components/common/SEOHead';
import { OrderTimeline } from '../components/tracking/OrderTimeline';
import { useStore } from '../context/StoreContext';
import type { Order } from '../types';

export const TrackOrderPage: React.FC = () => {
  const { notify } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialOrder = searchParams.get('order_number') || '';
  const initialContact = searchParams.get('contact') || '';

  const [orderNumber, setOrderNumber] = useState(initialOrder);
  const [contact, setContact] = useState(initialContact);
  const [loading, setLoading] = useState(false);
  const [order, setOrder] = useState<Order | null>(null);

  const performLookup = useCallback(
    async (ordNum: string, contactVal: string, syncUrl = false) => {
      const cleanOrder = ordNum.trim();
      const cleanContact = contactVal.trim();
      if (!cleanOrder || !cleanContact) return;
      setLoading(true);
      try {
        const res = await apiFetch<{ ok: true; order: Order }>(
          `/orders/track?order_number=${encodeURIComponent(cleanOrder)}&contact=${encodeURIComponent(cleanContact)}`
        );
        setOrder(res.order);
        if (syncUrl) {
          setSearchParams({ order_number: cleanOrder, contact: cleanContact }, { replace: true });
        }
      } catch (err) {
        setOrder(null);
        notify(err instanceof Error ? err.message : 'Order not found.', 'error');
      } finally {
        setLoading(false);
      }
    },
    [notify, setSearchParams]
  );

  useEffect(() => {
    if (initialOrder.trim() && initialContact.trim()) {
      setOrderNumber(initialOrder);
      setContact(initialContact);
      performLookup(initialOrder, initialContact, false);
    }
  }, [initialOrder, initialContact, performLookup]);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    await performLookup(orderNumber, contact, true);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 space-y-10">
      <SEOHead
        title="Track Your Order | Aakaaram Studio"
        description="Track your 3D-printed product from Order Placed, Printing in Progress, Quality Check, Packed, and Shipped to Delivered."
        canonicalPath="/track-order"
      />

      <div className="text-center max-w-2xl mx-auto space-y-3">
        <span className="text-xs font-semibold uppercase tracking-[0.18em] text-burnt">Live Studio Status</span>
        <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-charcoal">Track Your Order</h1>
        <p className="text-sm text-warmgray">
          Enter your Aakaaram Studio Order ID and the email address or 10-digit mobile number used at checkout.
        </p>
      </div>

      <form onSubmit={handleLookup} className="studio-card p-6 max-w-3xl mx-auto grid sm:grid-cols-12 gap-3">
        <input
          type="text"
          required
          value={orderNumber}
          onChange={(e) => setOrderNumber(e.target.value)}
          placeholder="Order ID (e.g. AAK-20261129-ABCD)"
          className="studio-input sm:col-span-5 uppercase"
        />
        <input
          type="text"
          required
          value={contact}
          onChange={(e) => setContact(e.target.value)}
          placeholder="Email or Mobile Number"
          className="studio-input sm:col-span-5"
        />
        <button
          type="submit"
          disabled={loading}
          className="sm:col-span-2 px-5 py-3 rounded-xl bg-burnt hover:bg-burntHover disabled:opacity-50 text-ivory text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition"
        >
          <Search className="w-4 h-4" /> {loading ? 'Searching...' : 'Track'}
        </button>
      </form>

      {order && (
        <div className="space-y-8 animate-fade-up">
          <div className="studio-card p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs uppercase tracking-wider text-warmgray">
                Order #{order.order_number} • {new Date(order.created_at).toLocaleDateString('en-IN')}
              </div>
              <div className="font-serif text-3xl font-semibold text-charcoal mt-0.5 capitalize">
                {order.order_status.replace(/_/g, ' ')}
              </div>
              {order.tracking_number && (
                <div className="text-xs text-burnt font-medium mt-1 flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5" />
                  {order.courier_name ? `${order.courier_name} • ` : ''}Tracking: {order.tracking_number}
                </div>
              )}
              {order.estimated_delivery && (
                <div className="text-xs text-warmgray mt-1">Estimated Delivery: {order.estimated_delivery}</div>
              )}
            </div>
            <div className="text-right tabular-nums">
              <div className="text-xs text-warmgray">Order Total</div>
              <div className="text-2xl font-semibold text-charcoal">{formatINR(order.total_inr)}</div>
              <div className="text-[11px] text-warmgray uppercase mt-0.5">
                {order.payment_method.replace(/_/g, ' ')} • {order.payment_status.replace(/_/g, ' ')}
              </div>
            </div>
          </div>

          <OrderTimeline currentStatus={order.order_status} history={order.status_history} />

          {/* Order Items, Delivery Address & Breakdown */}
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 studio-card p-6 space-y-4">
              <h2 className="font-serif text-2xl font-semibold text-charcoal">Items in This Order</h2>
              <div className="divide-y divide-charcoal/10">
                {order.items?.map((item) => {
                  const custs = item.customization_snapshot?.customizations || {};
                  const files = item.customization_snapshot?.uploaded_files || {};
                  return (
                    <div key={item.id} className="py-3.5 flex gap-4 text-sm">
                      {item.product_image && (
                        <img
                          src={item.product_image}
                          alt={item.product_name}
                          className="w-16 h-16 rounded-xl object-cover bg-cream shrink-0"
                        />
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-charcoal">
                          {item.product_name} × {item.quantity}
                        </div>
                        <div className="text-xs text-warmgray">
                          SKU: {item.sku}
                          {item.selected_color ? ` • Finish: ${item.selected_color}` : ''}
                        </div>
                        {(Object.keys(custs).length > 0 || Object.keys(files).length > 0) && (
                          <div className="mt-2 rounded-lg bg-cream/60 px-3 py-2 text-xs space-y-1">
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
                                <span className="font-medium text-charcoal">{f.original_name}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="font-semibold tabular-nums shrink-0">{formatINR(item.line_total)}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-5 space-y-6">
              <div className="studio-card p-6 space-y-2 text-sm">
                <h3 className="font-serif text-xl font-semibold text-charcoal flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-burnt" /> Delivery Address
                </h3>
                <div className="font-medium text-charcoal">{order.customer_name}</div>
                <div className="text-warmgray">
                  {order.shipping_address.address_line1}
                  {order.shipping_address.address_line2 ? `, ${order.shipping_address.address_line2}` : ''}
                </div>
                <div className="text-warmgray">
                  {order.shipping_address.city}, {order.shipping_address.state} - {order.shipping_address.pin_code}
                </div>
                <div className="text-xs text-warmgray pt-1">
                  {order.customer_phone} • {order.customer_email}
                </div>
              </div>

              <div className="studio-card p-6 space-y-2 text-sm">
                <h3 className="font-serif text-xl font-semibold text-charcoal mb-2">Price Summary</h3>
                <div className="flex justify-between text-warmgray">
                  <span>Base Subtotal</span>
                  <span className="tabular-nums text-charcoal">{formatINR(order.subtotal_inr)}</span>
                </div>
                {order.customization_total_inr > 0 && (
                  <div className="flex justify-between text-warmgray">
                    <span>Customization Charges</span>
                    <span className="tabular-nums text-burnt">{formatINR(order.customization_total_inr)}</span>
                  </div>
                )}
                {order.discount_inr > 0 && (
                  <div className="flex justify-between text-emerald-800">
                    <span>Discount{order.coupon_code ? ` (${order.coupon_code})` : ''}</span>
                    <span className="tabular-nums">-{formatINR(order.discount_inr)}</span>
                  </div>
                )}
                <div className="flex justify-between text-warmgray">
                  <span>Shipping & Handling</span>
                  <span className="tabular-nums text-charcoal">
                    {order.shipping_inr === 0 ? 'FREE' : formatINR(order.shipping_inr)}
                  </span>
                </div>
                {order.tax_inr > 0 && (
                  <div className="flex justify-between text-warmgray text-xs">
                    <span>GST Tax</span>
                    <span className="tabular-nums text-charcoal">{formatINR(order.tax_inr)}</span>
                  </div>
                )}
                <div className="flex justify-between font-semibold text-base text-charcoal pt-2 border-t border-charcoal/10">
                  <span>Total</span>
                  <span className="tabular-nums">{formatINR(order.total_inr)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
