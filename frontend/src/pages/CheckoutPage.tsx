import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CreditCard, ShieldCheck, Truck, Wallet, ClipboardList, Info } from 'lucide-react';
import { apiFetch, formatINR } from '../api/client';
import { SEOHead } from '../components/common/SEOHead';
import { useStore } from '../context/StoreContext';
import type { UserAddress } from '../types';

declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => { open: () => void };
  }
}

export const CheckoutPage: React.FC = () => {
  const { cart, user, settings, refreshCart, notify } = useStore();
  const navigate = useNavigate();

  const paymentCfg = settings?.payment;
  const anyEnabled = Boolean(
    paymentCfg?.cod_enabled ||
      paymentCfg?.order_request_enabled ||
      paymentCfg?.manual_upi_enabled ||
      paymentCfg?.razorpay_enabled
  );

  // R3 Priority: COD -> Order Request -> Manual UPI -> Razorpay (fallback Order Request)
  const defaultMethod = paymentCfg?.cod_enabled
    ? 'cod'
    : paymentCfg?.order_request_enabled
    ? 'order_request'
    : paymentCfg?.manual_upi_enabled
    ? 'manual_upi'
    : paymentCfg?.razorpay_enabled
    ? 'razorpay'
    : 'order_request';

  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [line1, setLine1] = useState('');
  const [line2, setLine2] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [country, setCountry] = useState('India');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<string>(defaultMethod);
  const [upiUtr, setUpiUtr] = useState('');
  const [savedAddresses, setSavedAddresses] = useState<UserAddress[]>([]);
  const [placing, setPlacing] = useState(false);

  useEffect(() => {
    setPaymentMethod(defaultMethod);
  }, [defaultMethod]);

  useEffect(() => {
    if (user) {
      setName((v) => v || user.name);
      setEmail((v) => v || user.email);
      setPhone((v) => v || user.phone || '');
      apiFetch<{ ok: true; addresses: UserAddress[] }>('/account/addresses')
        .then((res) => {
          setSavedAddresses(res.addresses || []);
          const def = res.addresses?.find((a) => a.is_default) || res.addresses?.[0];
          if (def) {
            setLine1(def.address_line1);
            setLine2(def.address_line2 || '');
            setCity(def.city);
            setStateName(def.state);
            setPinCode(def.pin_code);
            setCountry(def.country || 'India');
          }
        })
        .catch(() => {});
    }
  }, [user]);

  useEffect(() => {
    refreshCart(paymentMethod).catch(() => {});
  }, [paymentMethod, refreshCart]);

  const loadRazorpayScript = (): Promise<boolean> =>
    new Promise((resolve) => {
      if (window.Razorpay) return resolve(true);
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setPlacing(true);
    try {
      const res = await apiFetch<{
        ok: true;
        order: { order_number: string };
        razorpay: { order_id: string; key_id: string; amount_paise: number; currency: string } | null;
      }>('/checkout/place-order', {
        method: 'POST',
        body: JSON.stringify({
          customer_name: name,
          customer_email: email,
          customer_phone: phone,
          address_line1: line1,
          address_line2: line2,
          city,
          state: stateName,
          pin_code: pinCode,
          country,
          order_notes: notes,
          payment_method: paymentMethod,
          upi_utr_reference: upiUtr,
        }),
      });

      if (paymentMethod === 'razorpay' && res.razorpay) {
        const loaded = await loadRazorpayScript();
        if (!loaded || !window.Razorpay) {
          throw new Error('Could not load Razorpay Checkout script.');
        }
        const rzp = new window.Razorpay({
          key: res.razorpay.key_id,
          amount: res.razorpay.amount_paise,
          currency: res.razorpay.currency,
          name: 'Aakaaram Studio',
          description: `Order #${res.order.order_number}`,
          order_id: res.razorpay.order_id,
          prefill: { name, email, contact: phone },
          theme: { color: '#C85A32' },
          modal: {
            ondismiss: () => {
              notify(
                `Payment window closed. Order #${res.order.order_number} is saved as pending — you can complete payment or contact support.`,
                'info'
              );
            },
          },
          handler: async (response: Record<string, string>) => {
            try {
              await apiFetch('/checkout/verify-razorpay', {
                method: 'POST',
                body: JSON.stringify({
                  order_number: res.order.order_number,
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature,
                }),
              });
              await refreshCart();
              notify('Payment verified and order confirmed!');
              navigate(`/order-confirmation/${res.order.order_number}?contact=${encodeURIComponent(email)}`);
            } catch (err) {
              notify(
                err instanceof Error
                  ? err.message
                  : 'Payment verification failed. Please contact Aakaaram Studio with your order ID.',
                'error'
              );
            }
          },
        });
        rzp.open();
        setPlacing(false);
        return;
      }

      await refreshCart();
      notify('Order placed successfully!');
      navigate(`/order-confirmation/${res.order.order_number}?contact=${encodeURIComponent(email)}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to place order.', 'error');
    } finally {
      setPlacing(false);
    }
  };

  if (cart.items.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <SEOHead title="Checkout | Aakaaram Studio" />
        <h1 className="font-serif text-4xl font-semibold text-charcoal">Nothing to checkout yet</h1>
        <Link to="/shop" className="inline-block px-6 py-3 rounded-xl bg-charcoal text-ivory text-sm font-semibold">
          Browse Shop
        </Link>
      </div>
    );
  }

  const codFee = paymentMethod === 'cod' ? Number(settings?.shipping?.cod_fee_inr || 0) : 0;
  const baseShipping = Math.max(0, cart.summary.shipping_inr - codFee);
  const showOrderRequest = paymentCfg?.order_request_enabled || !anyEnabled;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <SEOHead title="Checkout | Aakaaram Studio" canonicalPath="/checkout" />
      <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-charcoal mb-8">Checkout</h1>

      <form onSubmit={handlePlaceOrder} className="grid lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* Saved Address Quick Fill */}
          {savedAddresses.length > 0 && (
            <div className="studio-card p-5 space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wider text-warmgray">Saved Delivery Addresses</div>
              <div className="flex flex-wrap gap-2.5">
                {savedAddresses.map((addr) => (
                  <button
                    key={addr.id}
                    type="button"
                    onClick={() => {
                      setName(addr.recipient_name);
                      setPhone(addr.phone);
                      setLine1(addr.address_line1);
                      setLine2(addr.address_line2 || '');
                      setCity(addr.city);
                      setStateName(addr.state);
                      setPinCode(addr.pin_code);
                    }}
                    className="px-3.5 py-2 rounded-xl border border-charcoal/15 bg-ivory text-xs font-medium hover:border-burnt transition text-left"
                  >
                    <strong>{addr.label}</strong> — {addr.city}, {addr.pin_code}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Customer & Shipping Details */}
          <div className="studio-card p-6 sm:p-8 space-y-5">
            <h2 className="font-serif text-2xl font-semibold text-charcoal">Delivery Details</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="studio-label">Customer Name *</label>
                <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className="studio-input" />
              </div>
              <div>
                <label className="studio-label">Mobile Number *</label>
                <input type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} className="studio-input" placeholder="+91 98765 43210" />
              </div>
            </div>
            <div>
              <label className="studio-label">Email Address *</label>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="studio-input" />
            </div>
            <div>
              <label className="studio-label">Complete Delivery Address *</label>
              <input type="text" required value={line1} onChange={(e) => setLine1(e.target.value)} className="studio-input" placeholder="House / Flat No., Building, Street" />
            </div>
            <div>
              <label className="studio-label">Landmark / Area (Optional)</label>
              <input type="text" value={line2} onChange={(e) => setLine2(e.target.value)} className="studio-input" />
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="lg:col-span-1">
                <label className="studio-label">City *</label>
                <input type="text" required value={city} onChange={(e) => setCity(e.target.value)} className="studio-input" />
              </div>
              <div className="lg:col-span-1">
                <label className="studio-label">State *</label>
                <input type="text" required value={stateName} onChange={(e) => setStateName(e.target.value)} className="studio-input" />
              </div>
              <div className="lg:col-span-1">
                <label className="studio-label">PIN Code *</label>
                <input type="text" required pattern="[0-9]{6}" maxLength={6} value={pinCode} onChange={(e) => setPinCode(e.target.value)} className="studio-input" placeholder="380015" />
              </div>
              <div className="lg:col-span-1">
                <label className="studio-label">Country</label>
                <input type="text" value={country} onChange={(e) => setCountry(e.target.value)} className="studio-input" />
              </div>
            </div>
            <div>
              <label className="studio-label">Order Notes (Optional)</label>
              <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="studio-input" placeholder="Gift message, delivery timing preference..." />
            </div>
          </div>

          {/* Payment Options Section (R3: COD / Order Request default + future-ready online gateways) */}
          <div className="studio-card p-6 sm:p-8 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-2xl font-semibold text-charcoal">Payment Options</h2>
              <span className="inline-flex items-center gap-1 text-xs text-warmgray">
                <ShieldCheck className="w-4 h-4 text-burnt" /> Server-Verified
              </span>
            </div>

            <div className="space-y-3">
              {paymentCfg?.cod_enabled && (
                <label className={`flex items-start gap-3.5 p-4 rounded-2xl border cursor-pointer transition ${paymentMethod === 'cod' ? 'border-burnt bg-burnt/5' : 'border-charcoal/15 bg-ivory'}`}>
                  <input type="radio" name="pay" checked={paymentMethod === 'cod'} onChange={() => setPaymentMethod('cod')} className="mt-1 accent-burnt" />
                  <div className="flex-1">
                    <div className="font-semibold text-sm text-charcoal flex items-center gap-2">
                      <Truck className="w-4 h-4 text-burnt" /> Cash on Delivery (COD)
                      {Number(settings?.shipping?.cod_fee_inr || 0) > 0 && (
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-cream text-warmgray">
                          +{formatINR(settings?.shipping?.cod_fee_inr)} fee
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-warmgray mt-1">Pay in cash or UPI upon delivery at your doorstep.</p>
                  </div>
                </label>
              )}

              {showOrderRequest && (
                <label className={`flex items-start gap-3.5 p-4 rounded-2xl border cursor-pointer transition ${paymentMethod === 'order_request' ? 'border-burnt bg-burnt/5' : 'border-charcoal/15 bg-ivory'}`}>
                  <input type="radio" name="pay" checked={paymentMethod === 'order_request'} onChange={() => setPaymentMethod('order_request')} className="mt-1 accent-burnt" />
                  <div className="flex-1">
                    <div className="font-semibold text-sm text-charcoal flex items-center gap-2">
                      <ClipboardList className="w-4 h-4 text-bronze" /> Direct Studio Order Confirmation
                    </div>
                    <p className="text-xs text-warmgray mt-1">
                      Confirm your order now and settle payment directly with Aakaaram Studio before dispatch.
                    </p>
                  </div>
                </label>
              )}

              {paymentCfg?.manual_upi_enabled && (
                <label className={`flex items-start gap-3.5 p-4 rounded-2xl border cursor-pointer transition ${paymentMethod === 'manual_upi' ? 'border-burnt bg-burnt/5' : 'border-charcoal/15 bg-ivory'}`}>
                  <input type="radio" name="pay" checked={paymentMethod === 'manual_upi'} onChange={() => setPaymentMethod('manual_upi')} className="mt-1 accent-burnt" />
                  <div className="flex-1 space-y-2.5">
                    <div className="font-semibold text-sm text-charcoal flex items-center gap-2">
                      <Wallet className="w-4 h-4 text-burnt" /> Direct UPI Transfer
                    </div>
                    <p className="text-xs text-warmgray">
                      Pay to UPI ID: <strong className="text-charcoal">{paymentCfg.manual_upi_id}</strong> ({paymentCfg.manual_upi_name || 'Aakaaram Studio'})
                    </p>
                    {paymentMethod === 'manual_upi' && (
                      <div className="space-y-3 pt-1">
                        {paymentCfg.manual_upi_qr_url && (
                          <div className="inline-block rounded-xl border border-charcoal/15 bg-white p-2.5">
                            <img
                              src={paymentCfg.manual_upi_qr_url}
                              alt="Aakaaram Studio UPI QR Code"
                              className="w-40 h-40 object-contain"
                            />
                          </div>
                        )}
                        <input
                          type="text"
                          required
                          value={upiUtr}
                          onChange={(e) => setUpiUtr(e.target.value)}
                          placeholder="Enter 12-digit UPI UTR / Reference Number"
                          className="studio-input"
                        />
                      </div>
                    )}
                  </div>
                </label>
              )}

              <div className={`p-4 rounded-2xl border ${paymentCfg?.razorpay_enabled ? (paymentMethod === 'razorpay' ? 'border-burnt bg-burnt/5' : 'border-charcoal/15 bg-ivory') : 'border-charcoal/10 bg-cream/50 opacity-75'}`}>
                <label className="flex items-start gap-3.5 cursor-pointer">
                  <input
                    type="radio"
                    name="pay"
                    disabled={!paymentCfg?.razorpay_enabled}
                    checked={paymentMethod === 'razorpay'}
                    onChange={() => setPaymentMethod('razorpay')}
                    className="mt-1 accent-burnt"
                  />
                  <div className="flex-1">
                    <div className="font-semibold text-sm text-charcoal flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-burnt" /> Razorpay Online Payment (UPI / Cards / Netbanking)
                      {!paymentCfg?.razorpay_enabled && (
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-beige text-warmgray">
                          Coming Soon
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-warmgray mt-1">
                      {paymentCfg?.razorpay_enabled
                        ? 'Instant encrypted checkout supporting GPay, PhonePe, Paytm, Visa, Mastercard & RuPay.'
                        : 'Online gateway integration is ready and can be enabled anytime from Admin Settings.'}
                    </p>
                  </div>
                </label>
              </div>
            </div>

            {paymentCfg?.future_payment_note?.trim() && (
              <div className="rounded-xl bg-cream/70 border border-charcoal/10 px-4 py-3 text-xs text-warmgray flex items-start gap-2.5">
                <Info className="w-4 h-4 text-bronze shrink-0 mt-0.5" />
                <span>{paymentCfg.future_payment_note}</span>
              </div>
            )}
          </div>
        </div>

        {/* Order Review Sidebar */}
        <div className="lg:col-span-5 studio-card p-6 sm:p-8 space-y-5 sticky top-28">
          <h2 className="font-serif text-2xl font-semibold text-charcoal">Order Summary</h2>
          <div className="divide-y divide-charcoal/10 max-h-80 overflow-y-auto pr-1">
            {cart.items.map((item) => {
              const hasCustomizations =
                Object.keys(item.customizations || {}).length > 0 ||
                Object.keys(item.uploaded_files || {}).length > 0;
              return (
                <div key={item.id} className="py-3 flex gap-3.5">
                  <img src={item.primary_image} alt={item.name} className="w-16 h-16 rounded-xl object-cover bg-cream shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-sm text-charcoal truncate">{item.name}</div>
                    <div className="text-xs text-warmgray">Qty {item.quantity} {item.selected_color ? `• ${item.selected_color}` : ''}</div>
                    {hasCustomizations && (
                      <div className="text-[11px] text-burnt mt-0.5">Personalized specifications attached</div>
                    )}
                  </div>
                  <div className="text-sm font-semibold tabular-nums text-charcoal">{formatINR(item.line_total)}</div>
                </div>
              );
            })}
          </div>

          <div className="space-y-2 text-sm pt-4 border-t border-charcoal/10">
            <div className="flex justify-between text-warmgray">
              <span>Merchandise Total</span>
              <span className="tabular-nums text-charcoal">{formatINR(cart.summary.merchandise_total_inr)}</span>
            </div>
            {cart.summary.discount_inr > 0 && (
              <div className="flex justify-between text-emerald-800">
                <span>Discount ({cart.summary.applied_coupon})</span>
                <span className="tabular-nums">-{formatINR(cart.summary.discount_inr)}</span>
              </div>
            )}
            <div className="flex justify-between text-warmgray">
              <span>Shipping</span>
              <span className="tabular-nums text-charcoal">
                {baseShipping === 0 ? 'FREE' : formatINR(baseShipping)}
              </span>
            </div>
            {codFee > 0 && (
              <div className="flex justify-between text-warmgray">
                <span>COD Handling Fee</span>
                <span className="tabular-nums text-charcoal">{formatINR(codFee)}</span>
              </div>
            )}
            {cart.summary.tax_inr > 0 && (
              <div className="flex justify-between text-warmgray text-xs">
                <span>
                  GST ({cart.summary.gst_rate_percent}%{cart.summary.prices_include_gst ? ' included' : ''})
                </span>
                <span className="tabular-nums text-charcoal">{formatINR(cart.summary.tax_inr)}</span>
              </div>
            )}
            <div className="flex justify-between text-lg font-semibold text-charcoal pt-3 border-t border-charcoal/10">
              <span>Final Payable</span>
              <span className="tabular-nums">{formatINR(cart.summary.total_inr)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={placing}
            className="w-full py-4 rounded-xl bg-burnt hover:bg-burntHover disabled:opacity-50 text-ivory text-sm font-semibold transition shadow-studio"
          >
            {placing ? 'Processing Order...' : `Place Order • ${formatINR(cart.summary.total_inr)}`}
          </button>
        </div>
      </form>
    </div>
  );
};
