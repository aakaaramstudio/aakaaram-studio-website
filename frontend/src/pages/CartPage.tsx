import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Minus, Plus, ShoppingBag, Tag, Trash2, X } from 'lucide-react';
import { formatINR } from '../api/client';
import { SEOHead } from '../components/common/SEOHead';
import { useStore } from '../context/StoreContext';

export const CartPage: React.FC = () => {
  const { cart, updateCartItem, removeCartItem, applyCoupon, notify } = useStore();
  const [couponInput, setCouponInput] = useState('');
  const [applying, setApplying] = useState(false);

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setApplying(true);
    try {
      await applyCoupon(couponInput.trim());
      setCouponInput('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Invalid coupon code.', 'error');
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <SEOHead title="Shopping Bag | Aakaaram Studio" canonicalPath="/cart" />
      <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-charcoal mb-8">Shopping Bag</h1>

      {cart.items.length === 0 ? (
        <div className="studio-card p-12 sm:p-16 text-center max-w-xl mx-auto space-y-4">
          <div className="w-20 h-20 rounded-full bg-cream flex items-center justify-center mx-auto">
            <ShoppingBag className="w-9 h-9 text-bronze" />
          </div>
          <h2 className="font-serif text-3xl font-semibold text-charcoal">Your studio bag is empty</h2>
          <p className="text-sm text-warmgray">
            Discover our 3D-printed home décor, lamps, miniatures, and personalized creations.
          </p>
          <div className="pt-2 flex flex-wrap justify-center gap-3">
            <Link to="/shop" className="px-6 py-3 rounded-xl bg-charcoal text-ivory text-sm font-semibold hover:bg-burnt transition">
              Explore Catalog
            </Link>
            <Link to="/custom-request" className="px-6 py-3 rounded-xl border border-charcoal/20 text-sm font-semibold hover:border-burnt transition">
              Custom 3D Request
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-10 items-start">
          {/* Cart Items */}
          <div className="lg:col-span-8 space-y-4">
            {cart.items.map((item) => (
              <div key={item.id} className="studio-card p-5 flex flex-col sm:flex-row gap-5">
                <Link to={`/product/${item.slug}`} className="w-28 h-28 rounded-xl overflow-hidden bg-cream shrink-0">
                  <img src={item.primary_image} alt={item.name} className="w-full h-full object-cover" />
                </Link>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <Link to={`/product/${item.slug}`} className="font-serif text-2xl font-semibold text-charcoal hover:text-burnt">
                        {item.name}
                      </Link>
                      <div className="text-xs text-warmgray mt-0.5">SKU: {item.sku} • {item.manufacturing_days}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeCartItem(item.id)}
                      className="text-warmgray hover:text-red-700 p-1"
                      aria-label="Remove item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {item.selected_color && (
                    <div className="mt-2 text-xs text-warmgray">
                      Finish / Color: <span className="font-medium text-charcoal">{item.selected_color}</span>
                    </div>
                  )}

                  {(Object.keys(item.customizations || {}).length > 0 || Object.keys(item.uploaded_files || {}).length > 0) && (
                    <div className="mt-3 rounded-xl bg-cream/60 border border-charcoal/5 p-3 grid sm:grid-cols-2 gap-1.5 text-xs">
                      {Object.entries(item.customizations || {}).map(([k, entry]) => (
                        <div key={k}>
                          <span className="text-warmgray">{entry.label}: </span>
                          <span className="font-medium text-charcoal">
                            {Array.isArray(entry.value) ? entry.value.join(', ') : entry.value}
                          </span>
                        </div>
                      ))}
                      {Object.entries(item.uploaded_files || {}).map(([k, file]) => (
                        <div key={k}>
                          <span className="text-warmgray">{file.label || 'File'}: </span>
                          <a
                            href={file.url}
                            target="_blank"
                            rel="noreferrer"
                            className="font-medium text-burnt underline break-all"
                          >
                            {file.original_name}
                          </a>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="mt-4 pt-3 border-t border-charcoal/10 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="inline-flex items-center rounded-xl border border-charcoal/15 bg-ivory">
                        <button type="button" onClick={() => updateCartItem(item.id, { quantity: item.quantity - 1 })} className="p-2 hover:text-burnt">
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-3 text-xs font-semibold tabular-nums">{item.quantity}</span>
                        <button type="button" onClick={() => updateCartItem(item.id, { quantity: item.quantity + 1 })} className="p-2 hover:text-burnt">
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      {item.is_customizable && (
                        <Link to={`/product/${item.slug}`} className="text-xs font-medium text-burnt hover:underline">
                          Configure another variant
                        </Link>
                      )}
                    </div>

                    <div className="text-right tabular-nums">
                      <div className="text-base font-semibold text-charcoal">{formatINR(item.line_total)}</div>
                      <div className="text-[11px] text-warmgray">
                        {formatINR(item.unit_total_price)} each
                        {item.unit_customization_price > 0 && ` (incl. +${formatINR(item.unit_customization_price)} custom)`}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Summary */}
          <div className="lg:col-span-4 studio-card p-6 space-y-5 sticky top-28">
            <h2 className="font-serif text-2xl font-semibold text-charcoal">Order Summary</h2>

            <form onSubmit={handleApplyCoupon} className="space-y-2">
              <label className="studio-label">Coupon Code</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="e.g. WELCOME10"
                  className="studio-input flex-1 uppercase"
                />
                <button
                  type="submit"
                  disabled={applying}
                  className="px-4 py-2.5 rounded-xl bg-charcoal hover:bg-burnt text-ivory text-xs font-semibold transition"
                >
                  Apply
                </button>
              </div>
              {cart.summary.applied_coupon && (
                <div className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-900/10 text-emerald-900 px-3 py-1.5 text-xs font-medium">
                  <Tag className="w-3.5 h-3.5" />
                  <span>{cart.summary.applied_coupon} applied (-{formatINR(cart.summary.discount_inr)})</span>
                  <button type="button" onClick={() => applyCoupon('')} className="ml-1 hover:text-red-700">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </form>

            <div className="space-y-2.5 text-sm pt-3 border-t border-charcoal/10">
              <div className="flex justify-between text-warmgray">
                <span>Base Subtotal</span>
                <span className="tabular-nums text-charcoal">{formatINR(cart.summary.subtotal_inr)}</span>
              </div>
              {cart.summary.customization_total_inr > 0 && (
                <div className="flex justify-between text-warmgray">
                  <span>Customization Charges</span>
                  <span className="tabular-nums text-burnt">{formatINR(cart.summary.customization_total_inr)}</span>
                </div>
              )}
              {cart.summary.discount_inr > 0 && (
                <div className="flex justify-between text-emerald-800">
                  <span>Coupon Discount</span>
                  <span className="tabular-nums">-{formatINR(cart.summary.discount_inr)}</span>
                </div>
              )}
              <div className="flex justify-between text-warmgray">
                <span>Shipping</span>
                <span className="tabular-nums text-charcoal">
                  {cart.summary.shipping_inr === 0 ? 'FREE' : formatINR(cart.summary.shipping_inr)}
                </span>
              </div>
              {cart.summary.shipping_inr > 0 && (
                <p className="text-[11px] text-bronze">
                  Free shipping on orders above {formatINR(cart.summary.free_shipping_threshold_inr)}
                </p>
              )}
              <div className="flex justify-between text-lg font-semibold text-charcoal pt-3 border-t border-charcoal/10">
                <span>Total Payable</span>
                <span className="tabular-nums">{formatINR(cart.summary.total_inr)}</span>
              </div>
              {cart.summary.tax_inr > 0 && (
                <p className="text-[11px] text-warmgray">
                  {cart.summary.prices_include_gst
                    ? `Includes ${cart.summary.gst_rate_percent}% GST (${formatINR(cart.summary.tax_inr)})`
                    : `+ ${cart.summary.gst_rate_percent}% GST (${formatINR(cart.summary.tax_inr)}) included in total`}
                </p>
              )}
            </div>

            <Link
              to="/checkout"
              className="w-full py-4 rounded-xl bg-burnt hover:bg-burntHover text-ivory text-sm font-semibold inline-flex items-center justify-center gap-2 transition shadow-studio"
            >
              Proceed to Checkout <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};
