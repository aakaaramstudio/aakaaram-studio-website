import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Layers,
  Minus,
  Plus,
  Ruler,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
  X,
  ZoomIn,
} from 'lucide-react';
import { apiFetch, formatINR } from '../api/client';
import { ProductCard } from '../components/common/ProductCard';
import { SEOHead } from '../components/common/SEOHead';
import { CustomizationBuilder } from '../components/product/CustomizationBuilder';
import { useStore } from '../context/StoreContext';
import type { ProductDetail, ProductSummary, UploadedFileMeta } from '../types';

export const ProductDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { addToCart, notify } = useStore();

  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [related, setRelated] = useState<ProductSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [zoomActive, setZoomActive] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 });
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxZoomed, setLightboxZoomed] = useState(false);

  const [quantity, setQuantity] = useState(1);
  const [selectedColor, setSelectedColor] = useState<string>('');
  const [customValues, setCustomValues] = useState<Record<string, string | string[]>>({});
  const [customUploads, setCustomUploads] = useState<Record<string, UploadedFileMeta>>({});
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);
    setActiveImageIdx(0);
    setLightboxOpen(false);
    setLightboxZoomed(false);
    setCustomValues({});
    setCustomUploads({});
    setQuantity(1);

    apiFetch<{ ok: true; product: ProductDetail; related_products: ProductSummary[] }>(`/products/${encodeURIComponent(slug)}`)
      .then((res) => {
        if (!active) return;
        setProduct(res.product);
        setRelated(res.related_products || []);

        const fields = res.product.customization_fields || [];
        const hasColorField =
          res.product.is_customizable && fields.some((f) => f.field_type === 'color');
        setSelectedColor(hasColorField ? '' : res.product.available_colors?.[0] || '');

        const defaults: Record<string, string | string[]> = {};
        for (const f of fields) {
          if (f.is_required && ['color', 'radio', 'size', 'select'].includes(f.field_type) && f.options.length > 0) {
            defaults[f.field_key] = f.options[0].value;
          }
        }
        setCustomValues(defaults);
      })
      .catch(() => {
        if (active) setProduct(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxOpen(false);
        setLightboxZoomed(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen]);

  const customizationExtra = useMemo(() => {
    if (!product || !product.is_customizable) return 0;
    let extra = 0;

    for (const f of product.customization_fields) {
      if (f.field_type === 'image_upload' || f.field_type === 'file_upload') {
        if (customUploads[f.field_key]) extra += Number(f.base_price_delta || 0);
        continue;
      }
      const val = customValues[f.field_key];
      if (f.field_type === 'multiselect') {
        const arr = Array.isArray(val) ? val : [];
        if (arr.length > 0) {
          extra += Number(f.base_price_delta || 0);
          for (const opt of f.options) {
            if (arr.includes(opt.value)) extra += Number(opt.price_delta || 0);
          }
        }
        continue;
      }
      const str = typeof val === 'string' ? val.trim() : '';
      if (!str) continue;
      extra += Number(f.base_price_delta || 0);
      if (['select', 'color', 'radio', 'size'].includes(f.field_type)) {
        const match = f.options.find((o) => o.value === str);
        if (match) extra += Number(match.price_delta || 0);
      }
    }
    return extra;
  }, [product, customValues, customUploads]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid lg:grid-cols-12 gap-10 animate-pulse">
          <div className="lg:col-span-6 aspect-square rounded-3xl bg-cream" />
          <div className="lg:col-span-6 space-y-5">
            <div className="h-6 bg-cream rounded w-1/3" />
            <div className="h-12 bg-cream rounded w-3/4" />
            <div className="h-24 bg-cream rounded" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-24 text-center">
        <h1 className="font-serif text-4xl font-semibold text-charcoal">Product Not Found</h1>
        <p className="text-warmgray mt-2">This creation may have been moved or unpublished.</p>
        <Link to="/shop" className="inline-block mt-6 px-6 py-3 rounded-xl bg-charcoal text-ivory text-sm font-semibold">
          Back to Shop
        </Link>
      </div>
    );
  }

  const gallery = product.images?.length
    ? product.images
    : [{ image_url: product.primary_image, alt_text: product.name }];
  const currentImg = gallery[activeImageIdx] || gallery[0];
  const hasDiscount =
    product.discount_price_inr !== null &&
    product.discount_price_inr > 0 &&
    product.discount_price_inr < product.price_inr;
  const hasCustomColorField =
    product.is_customizable &&
    (product.customization_fields || []).some((f) => f.field_type === 'color');
  const unitTotal = product.effective_price_inr + customizationExtra;
  const totalForQty = unitTotal * quantity;
  const outOfStock = product.stock_status === 'out_of_stock';

  const specEntries =
    product.specifications && !Array.isArray(product.specifications)
      ? Object.entries(product.specifications).filter(
          ([k, v]) => k && v !== null && v !== undefined && String(v).trim() !== ''
        )
      : [];

  const handleAdd = async () => {
    if (outOfStock) return;
    setAdding(true);
    try {
      await addToCart({
        product_id: product.id,
        quantity,
        selected_color: !hasCustomColorField && selectedColor ? selectedColor : null,
        customizations: customValues,
        uploaded_files: customUploads,
      });
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Please complete required customization fields.', 'error');
    } finally {
      setAdding(false);
    }
  };

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const toAbsUrl = (path: string) =>
    path.startsWith('http') ? path : `${origin}${path.startsWith('/') ? path : `/${path}`}`;

  const productSchema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    sku: product.sku,
    category: product.category_name,
    description: product.short_description || product.description,
    image: gallery.map((img) => toAbsUrl(img.image_url)),
    brand: { '@type': 'Brand', name: 'Aakaaram Studio' },
    offers: {
      '@type': 'Offer',
      url: `${origin}/product/${product.slug}`,
      priceCurrency: 'INR',
      price: product.effective_price_inr,
      availability: outOfStock ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock',
    },
  };

  if (specEntries.length > 0) {
    productSchema.additionalProperty = specEntries.map(([name, value]) => ({
      '@type': 'PropertyValue',
      name,
      value: String(value),
    }));
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-16">
      <SEOHead
        title={`${product.name} | Aakaaram Studio`}
        description={product.short_description || product.description.slice(0, 155)}
        canonicalPath={`/product/${product.slug}`}
        image={currentImg.image_url}
        type="product"
        structuredData={productSchema}
      />

      {/* Breadcrumb */}
      <nav className="text-xs text-warmgray mb-6 flex flex-wrap items-center gap-2">
        <Link to="/" className="hover:text-burnt">Home</Link>
        <span>/</span>
        <Link to={`/categories/${product.category_slug}`} className="hover:text-burnt">
          {product.category_name}
        </Link>
        <span>/</span>
        <span className="text-charcoal font-medium">{product.name}</span>
      </nav>

      <div className="grid lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        {/* Gallery with interactive hover zoom + click/tap lightbox */}
        <div className="lg:col-span-6 space-y-4 lg:sticky lg:top-28">
          <div
            role="button"
            tabIndex={0}
            aria-label="Open product image gallery lightbox"
            onClick={() => {
              setLightboxZoomed(false);
              setLightboxOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setLightboxZoomed(false);
                setLightboxOpen(true);
              }
            }}
            className="relative aspect-square rounded-3xl overflow-hidden bg-cream border border-charcoal/10 cursor-zoom-in"
            onMouseEnter={() => setZoomActive(true)}
            onMouseLeave={() => setZoomActive(false)}
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              setZoomOrigin({
                x: ((e.clientX - rect.left) / rect.width) * 100,
                y: ((e.clientY - rect.top) / rect.height) * 100,
              });
            }}
          >
            <img
              src={currentImg.image_url}
              alt={currentImg.alt_text || product.name}
              style={
                zoomActive
                  ? { transform: 'scale(1.65)', transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%` }
                  : undefined
              }
              className="w-full h-full object-cover transition-transform duration-200 ease-out"
            />
            <span className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 rounded-full bg-ivory/90 px-3 py-1.5 text-[11px] font-medium text-charcoal shadow-sm pointer-events-none">
              <ZoomIn className="w-3.5 h-3.5 text-burnt" />
              <span className="sm:hidden">Tap to zoom</span>
              <span className="hidden sm:inline">Hover or click to zoom</span>
            </span>
          </div>

          {gallery.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {gallery.map((img, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setActiveImageIdx(i)}
                  className={`w-20 h-20 rounded-xl overflow-hidden border-2 shrink-0 transition ${
                    i === activeImageIdx ? 'border-burnt' : 'border-transparent opacity-70 hover:opacity-100'
                  }`}
                >
                  <img src={img.image_url} alt="" className="w-full h-full object-cover bg-cream" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details & Configurator */}
        <div className="lg:col-span-6 space-y-6">
          <div>
            <div className="flex flex-wrap items-center gap-2.5 text-xs mb-2">
              <span className="uppercase tracking-[0.15em] text-bronze font-semibold">{product.category_name}</span>
              <span className="text-warmgray">• SKU: {product.sku}</span>
              {product.is_sample && (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-semibold">
                  Sample Catalog Item
                </span>
              )}
            </div>
            <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-charcoal leading-tight">
              {product.name}
            </h1>
            {product.short_description && (
              <p className="text-base text-warmgray mt-3 leading-relaxed">{product.short_description}</p>
            )}
          </div>

          {/* Price */}
          <div className="flex items-baseline gap-3 pb-5 border-b border-charcoal/10 tabular-nums">
            <span className="text-3xl font-semibold text-charcoal">{formatINR(unitTotal)}</span>
            {hasDiscount && (
              <span className="text-lg text-warmgray line-through">{formatINR(product.price_inr)}</span>
            )}
            <span className="text-xs text-warmgray ml-auto">
              {product.stock_status === 'in_stock'
                ? 'In Stock — Ready to Ship'
                : product.stock_status === 'made_to_order'
                ? `Made to Order (${product.manufacturing_days})`
                : 'Out of Stock'}
            </span>
          </div>

          {/* Standard Color Selection (shown whenever there is no color customization field) */}
          {product.available_colors?.length > 0 && !hasCustomColorField && (
            <div>
              <label className="studio-label">Finish / Color</label>
              <div className="flex flex-wrap gap-2">
                {product.available_colors.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setSelectedColor(c)}
                    className={`px-4 py-2 rounded-xl border text-xs font-medium transition ${
                      selectedColor === c
                        ? 'border-burnt bg-burnt/10 text-charcoal font-semibold'
                        : 'border-charcoal/15 bg-offwhite text-charcoal hover:border-charcoal/40'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Dynamic Customization System */}
          {product.is_customizable && product.customization_fields.length > 0 && (
            <CustomizationBuilder
              fields={product.customization_fields}
              values={customValues}
              uploads={customUploads}
              onChangeValue={(key, val) => setCustomValues((prev) => ({ ...prev, [key]: val }))}
              onChangeUpload={(key, file) => setCustomUploads((prev) => ({ ...prev, [key]: file }))}
              onRemoveUpload={(key) =>
                setCustomUploads((prev) => {
                  const next = { ...prev };
                  delete next[key];
                  return next;
                })
              }
            />
          )}

          {/* Live Order Summary */}
          <div className="rounded-2xl bg-offwhite border border-charcoal/10 p-5 space-y-4">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-warmgray">
                <span>Base Price</span>
                <span className="tabular-nums text-charcoal">{formatINR(product.effective_price_inr)}</span>
              </div>
              {customizationExtra > 0 && (
                <div className="flex justify-between text-warmgray">
                  <span>Customization Charges</span>
                  <span className="tabular-nums text-burnt font-medium">+{formatINR(customizationExtra)}</span>
                </div>
              )}
              <div className="flex justify-between font-semibold text-base text-charcoal pt-2 border-t border-charcoal/10">
                <span>Total ({quantity} {quantity === 1 ? 'item' : 'items'})</span>
                <span className="tabular-nums">{formatINR(totalForQty)}</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <div className="inline-flex items-center justify-between rounded-xl border border-charcoal/20 bg-ivory px-2">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="p-3 hover:text-burnt"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="px-4 font-semibold tabular-nums">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(50, q + 1))}
                  className="p-3 hover:text-burnt"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={outOfStock || adding}
                onClick={handleAdd}
                className="flex-1 rounded-xl bg-burnt hover:bg-burntHover disabled:opacity-50 text-ivory py-3.5 px-6 text-sm font-semibold inline-flex items-center justify-center gap-2 transition shadow-studio"
              >
                {product.is_customizable ? <Sparkles className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
                {outOfStock ? 'Out of Stock' : adding ? 'Adding to Bag...' : 'Add to Cart'}
              </button>
            </div>
          </div>

          {/* Key Specs Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            <div className="rounded-xl bg-offwhite border border-charcoal/10 p-3.5 flex items-start gap-2.5">
              <Layers className="w-4 h-4 text-burnt shrink-0 mt-0.5" />
              <div>
                <div className="text-warmgray">Material</div>
                <div className="font-semibold text-charcoal mt-0.5">{product.material}</div>
              </div>
            </div>
            {product.dimensions && (
              <div className="rounded-xl bg-offwhite border border-charcoal/10 p-3.5 flex items-start gap-2.5">
                <Ruler className="w-4 h-4 text-burnt shrink-0 mt-0.5" />
                <div>
                  <div className="text-warmgray">Dimensions</div>
                  <div className="font-semibold text-charcoal mt-0.5">{product.dimensions}</div>
                </div>
              </div>
            )}
            <div className="rounded-xl bg-offwhite border border-charcoal/10 p-3.5 flex items-start gap-2.5">
              <Clock className="w-4 h-4 text-burnt shrink-0 mt-0.5" />
              <div>
                <div className="text-warmgray">Print Time</div>
                <div className="font-semibold text-charcoal mt-0.5">{product.manufacturing_days}</div>
              </div>
            </div>
          </div>

          {/* Description & Detailed Specs */}
          <div className="space-y-5 pt-4 border-t border-charcoal/10">
            <div>
              <h2 className="font-serif text-2xl font-semibold text-charcoal mb-2">Studio Notes</h2>
              <p className="text-sm text-warmgray leading-relaxed whitespace-pre-line">{product.description}</p>
            </div>

            {(specEntries.length > 0 || Boolean(product.weight_grams)) && (
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-warmgray mb-2.5">
                  Technical Specifications
                </h3>
                <div className="rounded-2xl bg-offwhite border border-charcoal/10 divide-y divide-charcoal/10 text-sm">
                  {specEntries.map(([k, v]) => (
                    <div key={k} className="px-4 py-3 flex justify-between gap-4">
                      <span className="text-warmgray">{k}</span>
                      <span className="font-medium text-charcoal text-right">{String(v)}</span>
                    </div>
                  ))}
                  {Boolean(product.weight_grams) && (
                    <div className="px-4 py-3 flex justify-between gap-4">
                      <span className="text-warmgray">Approx. Weight</span>
                      <span className="font-medium text-charcoal">{product.weight_grams} g</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="rounded-2xl bg-cream/60 border border-charcoal/10 p-4 space-y-2 text-xs text-warmgray">
              <div className="flex items-center gap-2 text-charcoal font-medium">
                <Truck className="w-4 h-4 text-burnt" /> {product.shipping_info || 'Pan-India Tracked Shipping'}
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-bronze" /> Every piece passes manual quality check before dispatch.
              </div>
              {product.tags?.length > 0 && (
                <div className="pt-1 flex flex-wrap gap-1.5">
                  {product.tags.map((t) => (
                    <span key={t.id} className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-offwhite border border-charcoal/10 text-[11px]">
                      <Check className="w-3 h-3 text-burnt" /> {t.name}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="mt-20 pt-14 border-t border-charcoal/10">
          <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-charcoal mb-8">
            You May Also Like
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}

      {/* Fullscreen Mobile & Desktop Lightbox Modal */}
      {lightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${product.name} image preview`}
          className="fixed inset-0 z-50 bg-charcoal/90 backdrop-blur-sm flex flex-col items-center justify-center p-4"
          onClick={() => {
            setLightboxOpen(false);
            setLightboxZoomed(false);
          }}
        >
          <div
            className="w-full max-w-4xl flex items-center justify-between text-ivory mb-3"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="text-xs font-medium text-ivory/80 truncate pr-4">
              {product.name} ({activeImageIdx + 1}/{gallery.length})
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setLightboxZoomed((z) => !z)}
                className="px-3 py-1.5 rounded-full bg-ivory/15 hover:bg-ivory/25 text-xs font-semibold inline-flex items-center gap-1.5 transition"
              >
                <ZoomIn className="w-3.5 h-3.5" /> {lightboxZoomed ? 'Reset Zoom' : 'Zoom 2×'}
              </button>
              <button
                type="button"
                aria-label="Close image lightbox"
                onClick={() => {
                  setLightboxOpen(false);
                  setLightboxZoomed(false);
                }}
                className="p-2 rounded-full bg-ivory/15 hover:bg-ivory/25 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div
            className="relative w-full max-w-3xl max-h-[75vh] aspect-square rounded-2xl overflow-auto bg-charcoal flex items-center justify-center"
            onClick={(e) => {
              e.stopPropagation();
              setLightboxZoomed((z) => !z);
            }}
          >
            <img
              src={currentImg.image_url}
              alt={currentImg.alt_text || product.name}
              className={`max-h-full max-w-full object-contain transition-transform duration-300 ${
                lightboxZoomed ? 'scale-150 cursor-zoom-out' : 'cursor-zoom-in'
              }`}
            />
            {gallery.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous image"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveImageIdx((i) => (i - 1 + gallery.length) % gallery.length);
                  }}
                  className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-charcoal/70 text-ivory hover:bg-charcoal transition"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  aria-label="Next image"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveImageIdx((i) => (i + 1) % gallery.length);
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-charcoal/70 text-ivory hover:bg-charcoal transition"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
