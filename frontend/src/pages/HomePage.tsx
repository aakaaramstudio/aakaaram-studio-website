import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Compass,
  Instagram,
  Layers,
  PackageCheck,
  Palette,
  Printer,
  RefreshCw,
  ShieldCheck,
  Sliders,
  Sparkles,
} from 'lucide-react';
import { apiFetch } from '../api/client';
import { ProductCard } from '../components/common/ProductCard';
import { SEOHead } from '../components/common/SEOHead';
import { useStore } from '../context/StoreContext';
import type { ProductSummary } from '../types';

export const HomePage: React.FC = () => {
  const { categories, banners, settings, notify } = useStore();
  const [bestSellers, setBestSellers] = useState<ProductSummary[]>([]);
  const [featuredCreations, setFeaturedCreations] = useState<ProductSummary[]>([]);
  const [newArrivals, setNewArrivals] = useState<ProductSummary[]>([]);
  const [loadingProds, setLoadingProds] = useState(true);
  const [prodError, setProdError] = useState<string | null>(null);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [submittingNews, setSubmittingNews] = useState(false);

  const loadHomeProducts = useCallback(async () => {
    setLoadingProds(true);
    setProdError(null);
    try {
      const [bestRes, featRes, newRes] = await Promise.all([
        apiFetch<{ ok: true; products: ProductSummary[] }>('/products?bestseller=1&limit=8'),
        apiFetch<{ ok: true; products: ProductSummary[] }>('/products?featured=1&limit=4'),
        apiFetch<{ ok: true; products: ProductSummary[] }>('/products?sort=newest&limit=8'),
      ]);
      setBestSellers(bestRes.products || []);
      setFeaturedCreations(featRes.products || []);
      setNewArrivals(newRes.products || []);
    } catch (err) {
      setProdError(err instanceof Error ? err.message : 'Unable to load products right now.');
    } finally {
      setLoadingProds(false);
    }
  }, []);

  useEffect(() => {
    loadHomeProducts();
  }, [loadHomeProducts]);

  const heroBanner = banners.find((b) => b.slot === 'hero');
  const customBanner = banners.find((b) => b.slot === 'custom_promo');
  const instaGallery = settings?.instagram_gallery || [];
  const instaUrl = settings?.general?.instagram_url || 'https://www.instagram.com/aakaaram_studio/';

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setSubmittingNews(true);
    try {
      const res = await apiFetch<{ ok: true; message: string }>('/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email: newsletterEmail }),
      });
      notify(res.message);
      setNewsletterEmail('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Subscription failed.', 'error');
    } finally {
      setSubmittingNews(false);
    }
  };

  return (
    <div>
      <SEOHead
        title={settings?.seo?.site_title?.trim() || 'Aakaaram Studio | Designed Digitally. Crafted in 3D.'}
        description={
          settings?.seo?.meta_description?.trim() ||
          'India-based 3D printing studio crafting bespoke home décor, personalized gifts, artistic miniatures, shadow lamps, and custom 3D-printed products.'
        }
        canonicalPath="/"
      />

      {/* Section 1: Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-ivory via-ivory to-cream/70 pt-10 pb-20 lg:pt-16 lg:pb-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6 animate-fade-up">
            <div className="inline-flex items-center gap-2 rounded-full bg-offwhite border border-charcoal/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-bronze">
              <span>{heroBanner?.subtitle || 'Aakaaram Studio • Turning Imagination Into Reality'}</span>
            </div>

            <h1 className="font-serif text-5xl sm:text-6xl lg:text-7xl font-semibold text-charcoal leading-[1.04]">
              {heroBanner?.title || 'Designed Digitally. Crafted in 3D.'}
            </h1>

            <p className="text-base sm:text-lg text-warmgray leading-relaxed max-w-xl">
              {heroBanner?.description ||
                'Discover unique 3D-printed creations, personalized gifts, artistic miniatures and innovative products made just for you.'}
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                to={heroBanner?.cta_primary_link || '/shop'}
                className="inline-flex items-center gap-2.5 rounded-2xl bg-charcoal hover:bg-burnt text-ivory px-7 py-4 text-sm font-semibold tracking-wide transition-all duration-300 shadow-studio"
              >
                {heroBanner?.cta_primary_text || 'Explore Collection'}
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to={heroBanner?.cta_secondary_link || '/custom-request'}
                className="inline-flex items-center gap-2 rounded-2xl bg-offwhite border border-charcoal/20 hover:border-burnt hover:text-burnt text-charcoal px-7 py-4 text-sm font-semibold tracking-wide transition-all duration-300"
              >
                <Sparkles className="w-4 h-4 text-burnt" />
                {heroBanner?.cta_secondary_text || 'Create Something Custom'}
              </Link>
            </div>

            <div className="pt-4 grid grid-cols-3 gap-6 max-w-md border-t border-charcoal/10 text-xs text-warmgray">
              <div>
                <div className="font-semibold text-charcoal text-sm">0.08–0.16 mm</div>
                <div>Layer Precision</div>
              </div>
              <div>
                <div className="font-semibold text-charcoal text-sm">Made in India</div>
                <div>Ahmedabad Studio</div>
              </div>
              <div>
                <div className="font-semibold text-charcoal text-sm">100% Bespoke</div>
                <div>Custom Prints</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative rounded-3xl overflow-hidden shadow-studioLg border border-charcoal/10 bg-cream aspect-[16/11] lg:aspect-[5/4]">
              <img
                src={heroBanner?.image_url || '/assets/images/hero-showcase.jpg'}
                alt="Aakaaram Studio precision 3D printed collection"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Shop by Category */}
      <section className="py-20 bg-offwhite border-y border-charcoal/[0.06]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
            <div>
              <span className="text-xs font-semibold uppercase tracking-[0.18em] text-burnt">Curated Collections</span>
              <h2 className="font-serif text-4xl sm:text-5xl font-semibold text-charcoal mt-1.5">
                Shop by Category
              </h2>
            </div>
            <Link to="/categories" className="text-sm font-semibold text-charcoal hover:text-burnt inline-flex items-center gap-1.5">
              All Categories <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-5">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/categories/${cat.slug}`}
                className="group studio-card overflow-hidden flex flex-col"
              >
                <div className="aspect-square bg-cream overflow-hidden">
                  <img
                    src={cat.image_url || '/assets/images/prod-showpiece.jpg'}
                    alt={cat.name}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-500 ease-studio group-hover:scale-105"
                  />
                </div>
                <div className="p-3.5 text-center">
                  <h3 className="font-serif text-lg font-semibold text-charcoal group-hover:text-burnt transition-colors">
                    {cat.name}
                  </h3>
                  {typeof cat.product_count === 'number' && (
                    <div className="text-[11px] font-medium text-warmgray mt-0.5 tabular-nums">
                      {cat.product_count} Creations
                    </div>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Section 3: Best Sellers */}
      <section className="py-20 bg-ivory">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
            <div>
              <span className="text-xs font-semibold uppercase tracking-[0.18em] text-bronze">Studio Favorites</span>
              <h2 className="font-serif text-4xl sm:text-5xl font-semibold text-charcoal mt-1.5">
                Best Sellers
              </h2>
            </div>
            <Link to="/shop?sort=popular" className="text-sm font-semibold text-charcoal hover:text-burnt inline-flex items-center gap-1.5">
              Explore Best Sellers <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {loadingProds ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="rounded-2xl bg-offwhite border border-charcoal/10 p-4 space-y-4 animate-pulse">
                  <div className="aspect-square bg-cream rounded-xl" />
                  <div className="h-5 bg-cream rounded w-3/4" />
                  <div className="h-4 bg-cream rounded w-1/2" />
                </div>
              ))}
            </div>
          ) : prodError ? (
            <div className="rounded-2xl bg-offwhite border border-red-200 p-8 text-center space-y-3">
              <p className="text-sm text-warmgray">{prodError}</p>
              <button
                type="button"
                onClick={loadHomeProducts}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-burnt hover:bg-burntHover text-ivory text-xs font-semibold uppercase tracking-wider transition"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Retry
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {bestSellers.map((prod) => (
                <ProductCard key={prod.id} product={prod} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Featured Creations Showcase */}
      {(loadingProds || featuredCreations.length > 0) && (
        <section className="py-20 bg-offwhite border-t border-charcoal/[0.06]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
              <div>
                <span className="text-xs font-semibold uppercase tracking-[0.18em] text-burnt">Curator&apos;s Pick</span>
                <h2 className="font-serif text-4xl sm:text-5xl font-semibold text-charcoal mt-1.5">
                  Featured Creations
                </h2>
              </div>
              <Link to="/shop" className="text-sm font-semibold text-charcoal hover:text-burnt inline-flex items-center gap-1.5">
                Browse Collection <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {loadingProds ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="rounded-2xl bg-ivory border border-charcoal/10 p-4 space-y-4 animate-pulse">
                    <div className="aspect-square bg-cream rounded-xl" />
                    <div className="h-5 bg-cream rounded w-3/4" />
                    <div className="h-4 bg-cream rounded w-1/2" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {featuredCreations.map((prod) => (
                  <ProductCard key={prod.id} product={prod} />
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Section 4: Made Just for You */}
      <section className="py-20 bg-cream/70 border-y border-charcoal/[0.06]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl bg-offwhite border border-charcoal/10 shadow-studioLg overflow-hidden grid lg:grid-cols-12 items-center">
            <div className="lg:col-span-6 p-8 sm:p-12 lg:p-14 space-y-5">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-burnt">
                <Sparkles className="w-3.5 h-3.5" /> {customBanner?.subtitle || 'Made Just for You'}
              </span>
              <h2 className="font-serif text-4xl sm:text-5xl font-semibold text-charcoal leading-tight">
                {customBanner?.title || 'Your Idea. Our Creation.'}
              </h2>
              <p className="text-base text-warmgray leading-relaxed">
                {customBanner?.description ||
                  'Have something special in mind? We turn your ideas, names, photographs and concepts into personalized 3D-printed products.'}
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  to={customBanner?.cta_primary_link || '/custom-request'}
                  className="inline-flex items-center gap-2 rounded-2xl bg-burnt hover:bg-burntHover text-ivory px-7 py-3.5 text-sm font-semibold transition"
                >
                  {customBanner?.cta_primary_text || 'Customize Your Product'}
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/customized-products"
                  className="inline-flex items-center gap-2 rounded-2xl border border-charcoal/15 hover:border-charcoal px-6 py-3.5 text-sm font-semibold text-charcoal transition"
                >
                  Browse Customizable Items
                </Link>
              </div>
            </div>
            <div className="lg:col-span-6 h-72 sm:h-96 lg:h-full bg-cream">
              <img
                src={customBanner?.image_url || '/assets/images/custom-banner.jpg'}
                alt="Precision 3D printer crafting custom sculpture"
                loading="lazy"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Section 5: New Arrivals */}
      <section className="py-20 bg-ivory">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
            <div>
              <span className="text-xs font-semibold uppercase tracking-[0.18em] text-burnt">Fresh Off The Print Bed</span>
              <h2 className="font-serif text-4xl sm:text-5xl font-semibold text-charcoal mt-1.5">
                New Arrivals
              </h2>
            </div>
            <Link to="/shop?sort=newest" className="text-sm font-semibold text-charcoal hover:text-burnt inline-flex items-center gap-1.5">
              View All Products <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {loadingProds ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="rounded-2xl bg-offwhite border border-charcoal/10 p-4 space-y-4 animate-pulse">
                  <div className="aspect-square bg-cream rounded-xl" />
                  <div className="h-5 bg-cream rounded w-3/4" />
                  <div className="h-4 bg-cream rounded w-1/2" />
                </div>
              ))}
            </div>
          ) : prodError ? (
            <div className="rounded-2xl bg-offwhite border border-red-200 p-8 text-center space-y-3">
              <p className="text-sm text-warmgray">{prodError}</p>
              <button
                type="button"
                onClick={loadHomeProducts}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-burnt hover:bg-burntHover text-ivory text-xs font-semibold uppercase tracking-wider transition"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Retry
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {newArrivals.map((prod) => (
                <ProductCard key={prod.id} product={prod} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Section 6: Why Aakaaram Studio? */}
      <section className="py-20 bg-offwhite border-y border-charcoal/[0.06]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="text-xs font-semibold uppercase tracking-[0.18em] text-bronze">Studio Standards</span>
            <h2 className="font-serif text-4xl sm:text-5xl font-semibold text-charcoal mt-2">
              Why Aakaaram Studio?
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                icon: Palette,
                title: 'Creative Designs',
                desc: 'Original architectural forms, cultural motifs, and sculptural utility crafted in-house.',
              },
              {
                icon: Printer,
                title: 'Precision 3D Printing',
                desc: 'Calibrated multi-material printers running fine 0.08–0.16 mm layer tolerances.',
              },
              {
                icon: Sparkles,
                title: 'Personalized Products',
                desc: 'Tailored names, photographs, dimensions, lighting moods, and bespoke colorways.',
              },
              {
                icon: ShieldCheck,
                title: 'Made with Attention to Detail',
                desc: 'Hand-inspected, cleaned, and packed in protective keepsake packaging across India.',
              },
            ].map((item) => (
              <div key={item.title} className="studio-card p-7 space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-cream flex items-center justify-center text-burnt">
                  <item.icon className="w-6 h-6" />
                </div>
                <h3 className="font-serif text-2xl font-semibold text-charcoal">{item.title}</h3>
                <p className="text-sm text-warmgray leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section 7: How It Works */}
      <section className="py-20 bg-ivory">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="text-xs font-semibold uppercase tracking-[0.18em] text-burnt">From Concept to Doorstep</span>
            <h2 className="font-serif text-4xl sm:text-5xl font-semibold text-charcoal mt-2">
              How It Works
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                step: '01',
                icon: Compass,
                title: 'Explore',
                desc: 'Choose from our curated collection of décor, gifts, lamps, or miniatures.',
              },
              {
                step: '02',
                icon: Sliders,
                title: 'Personalize',
                desc: 'Select colors, names, sizes, lighting options, or upload your own reference.',
              },
              {
                step: '03',
                icon: Layers,
                title: 'Create',
                desc: 'We manufacture your piece in our Ahmedabad studio using precision 3D printing.',
              },
              {
                step: '04',
                icon: PackageCheck,
                title: 'Deliver',
                desc: 'Quality-checked and safely dispatched to reach your doorstep anywhere in India.',
              },
            ].map((s) => (
              <div key={s.step} className="relative rounded-2xl bg-offwhite border border-charcoal/10 p-7 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-serif text-3xl font-semibold text-bronze/60">{s.step}</span>
                  <s.icon className="w-5 h-5 text-burnt" />
                </div>
                <h3 className="font-serif text-2xl font-semibold text-charcoal">{s.title}</h3>
                <p className="text-sm text-warmgray leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section 8: Instagram Showcase */}
      <section className="py-20 bg-cream/60 border-y border-charcoal/[0.06]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <span className="text-xs font-semibold uppercase tracking-[0.18em] text-bronze">Studio Journal</span>
              <h2 className="font-serif text-4xl sm:text-5xl font-semibold text-charcoal mt-1.5">
                On Instagram {settings?.general?.instagram_handle || '@aakaaram_studio'}
              </h2>
            </div>
            <a
              href={instaUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-2xl bg-charcoal hover:bg-burnt text-ivory px-6 py-3 text-xs font-semibold uppercase tracking-wider transition"
            >
              <Instagram className="w-4 h-4" /> Follow Us
            </a>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {instaGallery.map((item, idx) => (
              <a
                key={idx}
                href={item.link || instaUrl}
                target="_blank"
                rel="noreferrer"
                className="group relative aspect-square rounded-2xl overflow-hidden bg-offwhite border border-charcoal/10"
              >
                <img
                  src={item.image_url}
                  alt={item.caption || 'Aakaaram Studio Instagram showcase'}
                  loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-charcoal/50 opacity-0 group-hover:opacity-100 transition-opacity p-3 flex items-end">
                  <span className="text-[11px] text-ivory line-clamp-2">{item.caption}</span>
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* Section 9: Newsletter */}
      <section className="py-20 bg-ivory">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 text-center space-y-5">
          <span className="text-xs font-semibold uppercase tracking-[0.18em] text-burnt">Stay Inspired</span>
          <h2 className="font-serif text-4xl sm:text-5xl font-semibold text-charcoal">
            Join the Studio Dispatch
          </h2>
          <p className="text-sm sm:text-base text-warmgray max-w-xl mx-auto">
            Receive early access to limited sculptural drops, festive gift editions, and studio offers.
          </p>
          <form onSubmit={handleNewsletter} className="mt-4 flex flex-col sm:flex-row gap-3 max-w-lg mx-auto">
            <input
              type="email"
              required
              value={newsletterEmail}
              onChange={(e) => setNewsletterEmail(e.target.value)}
              placeholder="Enter your email address..."
              className="studio-input flex-1"
            />
            <button
              type="submit"
              disabled={submittingNews}
              className="px-7 py-3.5 rounded-xl bg-burnt hover:bg-burntHover disabled:opacity-60 text-ivory text-sm font-semibold transition shrink-0"
            >
              {submittingNews ? 'Subscribing...' : 'Subscribe'}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
};
