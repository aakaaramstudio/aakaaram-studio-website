import React from 'react';
import { Link } from 'react-router-dom';
import { ShoppingBag, Sparkles, ArrowUpRight } from 'lucide-react';
import { formatINR } from '../../api/client';
import { useStore } from '../../context/StoreContext';
import type { ProductSummary } from '../../types';

interface ProductCardProps {
  product: ProductSummary;
  layout?: 'grid' | 'list';
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, layout = 'grid' }) => {
  const { addToCart } = useStore();
  const hasDiscount =
    product.discount_price_inr !== null &&
    product.discount_price_inr > 0 &&
    product.discount_price_inr < product.price_inr;
  const outOfStock = product.stock_status === 'out_of_stock';

  const availabilityLabel =
    product.stock_status === 'in_stock'
      ? 'Ready to Ship'
      : product.stock_status === 'made_to_order'
      ? 'Made to Order'
      : 'Out of Stock';

  const handleQuickAdd = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (outOfStock) return;
    await addToCart({
      product_id: product.id,
      quantity: 1,
      selected_color: product.available_colors?.[0] || null,
    });
  };

  if (layout === 'list') {
    return (
      <div className="studio-card p-4 sm:p-5 flex flex-col sm:flex-row gap-5 items-stretch">
        <Link
          to={`/product/${product.slug}`}
          className="relative w-full sm:w-52 aspect-square rounded-xl overflow-hidden bg-cream shrink-0 group"
        >
          <img
            src={product.primary_image}
            alt={product.name}
            loading="lazy"
            className="w-full h-full object-cover transition-transform duration-500 ease-studio group-hover:scale-105"
          />
          {product.is_customizable && (
            <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-ivory/95 px-2.5 py-1 text-[11px] font-semibold text-burnt border border-burnt/20">
              <Sparkles className="w-3 h-3" /> Customizable
            </span>
          )}
        </Link>

        <div className="flex-1 flex flex-col justify-between py-1">
          <div>
            <div className="flex items-center justify-between gap-2 text-xs text-warmgray mb-1.5">
              <span className="uppercase tracking-[0.14em] font-medium">{product.category_name}</span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                  outOfStock
                    ? 'bg-charcoal/10 text-warmgray'
                    : 'bg-emerald-900/10 text-emerald-900'
                }`}
              >
                {availabilityLabel}
              </span>
            </div>
            <Link to={`/product/${product.slug}`}>
              <h3 className="font-serif text-2xl font-semibold text-charcoal hover:text-burnt transition-colors">
                {product.name}
              </h3>
            </Link>
            {product.short_description && (
              <p className="text-sm text-warmgray mt-2 line-clamp-2">{product.short_description}</p>
            )}
            <div className="mt-3 flex flex-wrap gap-3 text-xs text-warmgray">
              <span>Material: <strong className="text-charcoal font-medium">{product.material}</strong></span>
              {product.dimensions && <span>Size: <strong className="text-charcoal font-medium">{product.dimensions}</strong></span>}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-charcoal/10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-baseline gap-2.5 tabular-nums">
              <span className="text-xl font-semibold text-charcoal">{formatINR(product.effective_price_inr)}</span>
              {hasDiscount && (
                <span className="text-sm text-warmgray line-through">{formatINR(product.price_inr)}</span>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <Link
                to={`/product/${product.slug}`}
                className="px-4 py-2.5 rounded-xl border border-charcoal/15 text-xs font-semibold uppercase tracking-wider text-charcoal hover:border-charcoal transition"
              >
                View Product
              </Link>
              {product.is_customizable ? (
                <Link
                  to={`/product/${product.slug}`}
                  className="px-4 py-2.5 rounded-xl bg-burnt hover:bg-burntHover text-ivory text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 transition"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Personalize
                </Link>
              ) : (
                <button
                  type="button"
                  disabled={outOfStock}
                  onClick={handleQuickAdd}
                  className="px-4 py-2.5 rounded-xl bg-charcoal hover:bg-burnt disabled:opacity-40 text-ivory text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 transition"
                >
                  <ShoppingBag className="w-3.5 h-3.5" /> Quick Add
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="studio-card group overflow-hidden flex flex-col">
      <Link to={`/product/${product.slug}`} className="relative aspect-square bg-cream overflow-hidden block">
        <img
          src={product.primary_image}
          alt={product.name}
          loading="lazy"
          className="w-full h-full object-cover transition-transform duration-700 ease-studio group-hover:scale-105"
        />
        <div className="absolute top-3 left-3 right-3 flex items-start justify-between gap-2 pointer-events-none">
          <div className="flex flex-wrap gap-1.5">
            {product.is_customizable && (
              <span className="inline-flex items-center gap-1 rounded-full bg-ivory/95 backdrop-blur-sm px-2.5 py-1 text-[11px] font-semibold text-burnt border border-burnt/20 shadow-sm">
                <Sparkles className="w-3 h-3" /> Customizable
              </span>
            )}
            {hasDiscount && (
              <span className="rounded-full bg-charcoal text-ivory px-2.5 py-1 text-[11px] font-semibold">
                Save {Math.round(((product.price_inr - (product.discount_price_inr || 0)) / product.price_inr) * 100)}%
              </span>
            )}
          </div>
        </div>
      </Link>

      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-[0.12em] text-warmgray mb-1.5">
            <span className="truncate">{product.category_name}</span>
            <span className={outOfStock ? 'text-red-700 font-medium' : 'text-bronze font-medium'}>
              {availabilityLabel}
            </span>
          </div>

          <Link to={`/product/${product.slug}`}>
            <h3 className="font-serif text-xl font-semibold text-charcoal leading-snug group-hover:text-burnt transition-colors line-clamp-2">
              {product.name}
            </h3>
          </Link>
        </div>

        <div className="mt-4 pt-3 border-t border-charcoal/[0.07]">
          <div className="flex items-baseline justify-between gap-2 mb-3">
            <div className="flex items-baseline gap-2 tabular-nums">
              <span className="text-lg font-semibold text-charcoal">{formatINR(product.effective_price_inr)}</span>
              {hasDiscount && (
                <span className="text-xs text-warmgray line-through">{formatINR(product.price_inr)}</span>
              )}
            </div>
            <span className="text-[11px] text-warmgray">{product.material}</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Link
              to={`/product/${product.slug}`}
              className="inline-flex items-center justify-center gap-1 rounded-xl border border-charcoal/15 py-2.5 px-3 text-xs font-semibold text-charcoal hover:border-charcoal transition"
            >
              View <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
            {product.is_customizable ? (
              <Link
                to={`/product/${product.slug}`}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-burnt hover:bg-burntHover text-ivory py-2.5 px-3 text-xs font-semibold transition"
              >
                <Sparkles className="w-3.5 h-3.5" /> Customize
              </Link>
            ) : (
              <button
                type="button"
                disabled={outOfStock}
                onClick={handleQuickAdd}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-charcoal hover:bg-burnt disabled:opacity-40 text-ivory py-2.5 px-3 text-xs font-semibold transition"
              >
                <ShoppingBag className="w-3.5 h-3.5" /> Quick Add
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
