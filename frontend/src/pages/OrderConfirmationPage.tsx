import React, { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Lock, Printer } from 'lucide-react';
import { apiFetch, formatINR } from '../api/client';
import { SEOHead } from '../components/common/SEOHead';
import { OrderTimeline } from '../components/tracking/OrderTimeline';
import { useStore } from '../context/StoreContext';
import type { Order } from '../types';

export const OrderConfirmationPage: React.FC = () => {
  const { orderNumber } = useParams<{ orderNumber: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, notify } = useStore();
  const contact = searchParams.get('contact') || '';

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [contactInput, setContactInput] = useState('');
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    if (!orderNumber) return;
    setLoading(true);
    setNeedsVerification(false);
    apiFetch<{ ok: true; order: Order }>(
      `/orders/${encodeURIComponent(orderNumber)}?contact=${encodeURIComponent(contact)}`
    )
      .then((res) => {
        setOrder(res.order);
        setNeedsVerification(false);
      })
      .catch(() => {
        setOrder(null);
        setNeedsVerification(true);
      })
      .finally(() => setLoading(false));
  }, [orderNumber, contact]);

  const handleVerifyContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderNumber || !contactInput.trim()) return;
    setVerifying(true);
    try {
      const cleanContact = contactInput.trim();
      const res = await apiFetch<{ ok: true; order: Order }>(
        `/orders/${encodeURIComponent(orderNumber)}?contact=${encodeURIComponent(cleanContact)}`
      );
      setOrder(res.order);
      setNeedsVerification(false);
      setSearchParams({ contact: cleanContact }, { replace: true });
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Verification failed. Check email or phone number.', 'error');
    } finally {
      setVerifying(false);
    }
  };

  if (loading) {
    return <div className="max-w-4xl mx-auto px-4 py-20 text-center text-warmgray">Loading your order confirmation...</div>;
  }

  const trackParams = new URLSearchParams();
  if (orderNumber) trackParams.set('order_number', orderNumber);
  const effectiveContact = contact || order?.customer_email || '';
  if (effectiveContact) trackParams.set('contact', effectiveContact);
  const trackUrl = `/track-order?${trackParams.toString()}`;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 space-y-8">
      <SEOHead title={`Order ${orderNumber} Confirmed | Aakaaram Studio`} />

      <div className="studio-card p-8 sm:p-10 text-center space-y-4">
        <div className="w-16 h-16 rounded-full bg-emerald-900/10 text-emerald-800 flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-9 h-9" />
        </div>
        <span className="text-xs font-semibold uppercase tracking-[0.18em] text-bronze">Order Confirmed</span>
        <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-charcoal">
          Thank You{order ? `, ${order.customer_name}` : ''}!
        </h1>
        <p className="text-sm text-warmgray max-w-lg mx-auto">
          Your order ID is <strong className="text-charcoal">{orderNumber}</strong>. Keep this ID handy to track live 3D printing and shipping updates.
        </p>
        <div className="pt-2 flex flex-wrap justify-center gap-3 no-print">
          <Link to={trackUrl} className="px-6 py-3 rounded-xl bg-charcoal text-ivory text-xs font-semibold uppercase tracking-wider hover:bg-burnt transition">
            Track Order Status
          </Link>
          {order && (
            <button
              type="button"
              onClick={() => window.print()}
              className="px-6 py-3 rounded-xl border border-charcoal/20 text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 hover:border-charcoal transition"
            >
              <Printer className="w-4 h-4" /> Print Invoice
            </button>
          )}
        </div>
      </div>

      {!order && needsVerification && (
        <form onSubmit={handleVerifyContact} className="studio-card p-6 sm:p-8 max-w-lg mx-auto space-y-4 no-print">
          <div className="flex items-center gap-2 text-charcoal font-serif text-2xl font-semibold">
            <Lock className="w-5 h-5 text-burnt" /> View Full Order & Invoice
          </div>
          <p className="text-xs text-warmgray">
            For your privacy, please enter the checkout email address or 10-digit mobile number to view your invoice and live tracking timeline.
          </p>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              required
              value={contactInput}
              onChange={(e) => setContactInput(e.target.value)}
              placeholder="Checkout Email or Mobile Number"
              className="studio-input flex-1"
            />
            <button
              type="submit"
              disabled={verifying}
              className="px-6 py-3 rounded-xl bg-burnt hover:bg-burntHover text-ivory text-xs font-semibold uppercase tracking-wider transition shrink-0"
            >
              {verifying ? 'Verifying...' : 'View Invoice'}
            </button>
          </div>
        </form>
      )}

      {order && (
        <>
          <div className="no-print">
            <OrderTimeline currentStatus={order.order_status} history={order.status_history} />
          </div>

          <div className="studio-card p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap justify-between gap-4 border-b border-charcoal/10 pb-4 text-sm">
              <div>
                <div className="text-xs uppercase tracking-wider text-warmgray">Invoice • Delivering To</div>
                <div className="font-semibold text-charcoal mt-1">{order.customer_name}</div>
                <div className="text-warmgray">
                  {order.shipping_address.address_line1}
                  {order.shipping_address.address_line2 ? `, ${order.shipping_address.address_line2}` : ''}
                </div>
                <div className="text-warmgray">
                  {order.shipping_address.city}, {order.shipping_address.state} - {order.shipping_address.pin_code}
                </div>
                <div className="text-xs text-warmgray mt-1">
                  {order.customer_phone} • {order.customer_email}
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs uppercase tracking-wider text-warmgray">Total Amount</div>
                <div className="text-2xl font-semibold text-charcoal tabular-nums mt-1">{formatINR(order.total_inr)}</div>
                <div className="text-xs text-warmgray uppercase">
                  {order.payment_method.replace(/_/g, ' ')} • {order.payment_status.replace(/_/g, ' ')}
                </div>
              </div>
            </div>

            <div className="divide-y divide-charcoal/10">
              {order.items?.map((item) => {
                const custs = item.customization_snapshot?.customizations || {};
                const files = item.customization_snapshot?.uploaded_files || {};
                return (
                  <div key={item.id} className="py-3.5 flex justify-between gap-4 text-sm">
                    <div className="space-y-1">
                      <div className="font-semibold text-charcoal">{item.product_name} × {item.quantity}</div>
                      <div className="text-xs text-warmgray">
                        SKU: {item.sku}
                        {item.selected_color ? ` • Finish: ${item.selected_color}` : ''}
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
                              <span className="text-warmgray">{f.label || 'File'}: </span>
                              {user ? (
                                <a href={f.url} target="_blank" rel="noreferrer" className="font-medium text-burnt underline">
                                  {f.original_name}
                                </a>
                              ) : (
                                <span className="font-medium text-charcoal">{f.original_name}</span>
                              )}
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

            <div className="pt-4 border-t border-charcoal/10 space-y-1.5 text-sm max-w-xs ml-auto">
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
                  <span>GST</span>
                  <span className="tabular-nums text-charcoal">{formatINR(order.tax_inr)}</span>
                </div>
              )}
              <div className="flex justify-between font-semibold text-base text-charcoal pt-2 border-t border-charcoal/10">
                <span>Grand Total</span>
                <span className="tabular-nums">{formatINR(order.total_inr)}</span>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
