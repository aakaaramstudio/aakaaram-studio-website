import React from 'react';
import { Link } from 'react-router-dom';
import { Minus, Plus, ShoppingBag, Trash2, X, ArrowRight } from 'lucide-react';
import { formatINR } from '../../api/client';
import { useStore } from '../../context/StoreContext';

export const CartDrawer: React.FC = () => {
  const { cart, cartDrawerOpen, setCartDrawerOpen, updateCartItem, removeCartItem } = useStore();

  if (!cartDrawerOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end no-print">
      <div className="fixed inset-0 bg-charcoal/40 backdrop-blur-xs" onClick={() => setCartDrawerOpen(false)} />
      <div className="relative w-full max-w-md bg-ivory h-full shadow-studioLg flex flex-col justify-between z-10">
        {/* Header */}
        <div className="px-6 py-5 border-b border-charcoal/10 flex items-center justify-between bg-offwhite">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-burnt" />
            <h2 className="font-serif text-2xl font-semibold text-charcoal">
              Your Bag ({cart.summary.item_count})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setCartDrawerOpen(false)}
            className="p-2 rounded-full hover:bg-cream text-warmgray transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Items */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {cart.items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <div className="w-20 h-20 rounded-full bg-cream flex items-center justify-center mb-4">
                <ShoppingBag className="w-8 h-8 text-bronze" />
              </div>
              <h3 className="font-serif text-2xl font-semibold text-charcoal">Your studio bag is empty</h3>
              <p className="text-sm text-warmgray mt-2 max-w-xs">
                Explore our handcrafted 3D-printed creations or design something uniquely yours.
              </p>
              <Link
                to="/shop"
                onClick={() => setCartDrawerOpen(false)}
                className="mt-6 px-6 py-3 rounded-xl bg-charcoal text-ivory text-xs font-semibold uppercase tracking-wider hover:bg-burnt transition"
              >
                Explore Collection
              </Link>
            </div>
          ) : (
            cart.items.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-2xl bg-offwhite border border-charcoal/10 flex gap-4"
              >
                <img
                  src={item.primary_image}
                  alt={item.name}
                  className="w-20 h-20 rounded-xl object-cover bg-cream shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <Link
                    to={`/product/${item.slug}`}
                    onClick={() => setCartDrawerOpen(false)}
                    className="font-serif text-lg font-semibold text-charcoal hover:text-burnt line-clamp-1"
                  >
                    {item.name}
                  </Link>
                  {item.selected_color && (
                    <p className="text-xs text-warmgray mt-0.5">Color: {item.selected_color}</p>
                  )}
                  {Object.keys(item.customizations || {}).length > 0 && (
                    <div className="mt-1.5 space-y-0.5 text-[11px] text-warmgray bg-cream/60 rounded-lg px-2.5 py-1.5">
                      {Object.entries(item.customizations).map(([k, entry]) => (
                        <div key={k} className="truncate">
                          <span className="font-medium text-charcoal">{entry.label}:</span>{' '}
                          {Array.isArray(entry.value) ? entry.value.join(', ') : entry.value}
                        </div>
                      ))}
                    </div>
                  )}
                  {Object.keys(item.uploaded_files || {}).length > 0 && (
                    <div className="mt-1.5 space-y-0.5 text-[11px] text-warmgray bg-cream/60 rounded-lg px-2.5 py-1.5">
                      {Object.entries(item.uploaded_files).map(([k, file]) => (
                        <div key={k} className="truncate">
                          <span className="font-medium text-charcoal">{file.label || k}:</span>{' '}
                          <a
                            href={file.url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-burnt underline"
                          >
                            {file.original_name}
                          </a>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="mt-3 flex items-center justify-between">
                    <div className="inline-flex items-center rounded-lg border border-charcoal/15 bg-ivory">
                      <button
                        type="button"
                        onClick={() => updateCartItem(item.id, { quantity: item.quantity - 1 })}
                        className="p-1.5 hover:text-burnt transition"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-2.5 text-xs font-semibold tabular-nums">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateCartItem(item.id, { quantity: item.quantity + 1 })}
                        className="p-1.5 hover:text-burnt transition"
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-sm font-semibold tabular-nums text-charcoal">
                        {formatINR(item.line_total)}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeCartItem(item.id)}
                        className="text-warmgray hover:text-red-700 transition"
                        aria-label="Remove item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        {cart.items.length > 0 && (
          <div className="p-6 border-t border-charcoal/10 bg-offwhite space-y-4">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-warmgray">
                <span>Merchandise Total</span>
                <span className="tabular-nums font-medium text-charcoal">
                  {formatINR(cart.summary.merchandise_total_inr)}
                </span>
              </div>
              <div className="flex justify-between text-xs text-warmgray">
                <span>Shipping</span>
                <span>
                  {cart.summary.shipping_inr === 0
                    ? 'FREE'
                    : formatINR(cart.summary.shipping_inr)}
                </span>
              </div>
              <div className="flex justify-between text-base font-semibold text-charcoal pt-2 border-t border-charcoal/10">
                <span>Estimated Total</span>
                <span className="tabular-nums">{formatINR(cart.summary.total_inr)}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Link
                to="/cart"
                onClick={() => setCartDrawerOpen(false)}
                className="py-3 px-4 rounded-xl border border-charcoal/20 text-center text-xs font-semibold uppercase tracking-wider text-charcoal hover:border-charcoal transition"
              >
                View Cart
              </Link>
              <Link
                to="/checkout"
                onClick={() => setCartDrawerOpen(false)}
                className="py-3 px-4 rounded-xl bg-burnt hover:bg-burntHover text-ivory text-center text-xs font-semibold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 transition"
              >
                Checkout <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
