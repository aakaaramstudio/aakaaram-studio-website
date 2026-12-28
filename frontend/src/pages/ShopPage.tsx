import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { LayoutGrid, List, SlidersHorizontal, Search, X, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { apiFetch } from '../api/client';
import { ProductCard } from '../components/common/ProductCard';
import { SEOHead } from '../components/common/SEOHead';
import { useStore } from '../context/StoreContext';
import type { PaginationMeta, ProductSummary } from '../types';

interface ShopPageProps {
  customizableOnly?: boolean;
}

const PAGE_LIMIT = 12;

export const ShopPage: React.FC<ShopPageProps> = ({ customizableOnly = false }) => {
  const { slug: routeCategorySlug } = useParams<{ slug?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { categories } = useStore();

  const [products, setProducts] = useState<ProductSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: PAGE_LIMIT,
    total: 0,
    total_pages: 1,
  });

  const q = searchParams.get('q') || '';
  const selectedCat = routeCategorySlug || searchParams.get('category') || '';
  const availability = searchParams.get('availability') || '';
  const sort = searchParams.get('sort') || 'newest';
  const minPrice = searchParams.get('min_price') || '';
  const maxPrice = searchParams.get('max_price') || '';
  const onlyCustom = customizableOnly || searchParams.get('customizable') === '1';
  const currentPage = Math.max(1, Number.parseInt(searchParams.get('page') || '1', 10) || 1);

  const [searchDraft, setSearchDraft] = useState(q);
  useEffect(() => {
    setSearchDraft(q);
  }, [q]);

  const updateParams = (updates: Record<string, string | null>, resetPage = true) => {
    const next = new URLSearchParams(searchParams);
    for (const [key, val] of Object.entries(updates)) {
      if (val === null || val === '') {
        next.delete(key);
      } else {
        next.set(key, val);
      }
    }
    if (resetPage && !('page' in updates)) {
      next.delete('page');
    }
    setSearchParams(next, { replace: true });
  };

  useEffect(() => {
    const handle = window.setTimeout(() => {
      if (searchDraft !== q) {
        updateParams({ q: searchDraft.trim() || null });
      }
    }, 250);
    return () => window.clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchDraft]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (selectedCat) params.set('category', selectedCat);
    if (availability) params.set('availability', availability);
    if (sort) params.set('sort', sort);
    if (minPrice) params.set('min_price', minPrice);
    if (maxPrice) params.set('max_price', maxPrice);
    if (onlyCustom) params.set('customizable', '1');
    params.set('page', String(currentPage));
    params.set('limit', String(PAGE_LIMIT));

    apiFetch<{ ok: true; products: ProductSummary[]; pagination: PaginationMeta }>(`/products?${params.toString()}`)
      .then((res) => {
        if (active) {
          setProducts(res.products || []);
          setPagination(
            res.pagination || {
              page: currentPage,
              limit: PAGE_LIMIT,
              total: res.products?.length || 0,
              total_pages: 1,
            }
          );
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load products.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [q, selectedCat, availability, sort, minPrice, maxPrice, onlyCustom, currentPage, reloadTick]);

  const activeCategoryObj = categories.find((c) => c.slug === selectedCat);
  const pageTitle = customizableOnly
    ? 'Customized 3D Products'
    : activeCategoryObj
    ? activeCategoryObj.name
    : 'Shop All Creations';

  const resetFilters = () => {
    setSearchDraft('');
    setSearchParams({}, { replace: true });
  };

  const hasActiveFilters = Boolean(
    q ||
      (!routeCategorySlug && selectedCat) ||
      availability ||
      minPrice ||
      maxPrice ||
      (sort && sort !== 'newest') ||
      (onlyCustom && !customizableOnly)
  );

  const goToPage = (p: number) => {
    const clamped = Math.max(1, Math.min(pagination.total_pages || 1, p));
    updateParams({ page: clamped === 1 ? null : String(clamped) }, false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const canonicalPath = customizableOnly
    ? '/customized-products'
    : routeCategorySlug
    ? `/categories/${routeCategorySlug}`
    : '/shop';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <SEOHead
        title={`${pageTitle} | Aakaaram Studio`}
        description={
          activeCategoryObj?.description ||
          'Browse Aakaaram Studio 3D-printed home décor, personalized gifts, miniatures, shadow lamps, and custom accessories.'
        }
        canonicalPath={canonicalPath}
      />

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-charcoal/10">
        <div>
          <span className="text-xs font-semibold uppercase tracking-[0.18em] text-burnt">
            {customizableOnly ? 'Made to Personalize' : 'Aakaaram Studio Collection'}
          </span>
          <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-charcoal mt-1.5">{pageTitle}</h1>
          {activeCategoryObj?.description && (
            <p className="text-sm text-warmgray mt-2 max-w-2xl">{activeCategoryObj.description}</p>
          )}
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-warmgray tabular-nums">
            {pagination.total} product{pagination.total === 1 ? '' : 's'}
          </span>
          <div className="inline-flex rounded-xl border border-charcoal/15 bg-offwhite p-1">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`p-2 rounded-lg transition ${viewMode === 'grid' ? 'bg-charcoal text-ivory' : 'text-warmgray'}`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              className={`p-2 rounded-lg transition ${viewMode === 'list' ? 'bg-charcoal text-ivory' : 'text-warmgray'}`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="py-6 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
        <div className="lg:col-span-4 relative">
          <Search className="w-4 h-4 text-warmgray absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchDraft}
            onChange={(e) => setSearchDraft(e.target.value)}
            placeholder="Search by product, material, or SKU..."
            className="studio-input pl-10"
          />
        </div>

        <div className="lg:col-span-8 flex flex-wrap items-center gap-2.5">
          {!routeCategorySlug && (
            <select
              value={selectedCat}
              onChange={(e) => updateParams({ category: e.target.value || null })}
              className="studio-input w-auto min-w-[170px]"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          )}

          <select
            value={availability}
            onChange={(e) => updateParams({ availability: e.target.value || null })}
            className="studio-input w-auto"
          >
            <option value="">All Availability</option>
            <option value="in_stock">Ready to Ship</option>
            <option value="made_to_order">Made to Order</option>
          </select>

          <input
            type="number"
            min={0}
            placeholder="Min ₹"
            value={minPrice}
            onChange={(e) => updateParams({ min_price: e.target.value || null })}
            className="studio-input w-24"
          />
          <input
            type="number"
            min={0}
            placeholder="Max ₹"
            value={maxPrice}
            onChange={(e) => updateParams({ max_price: e.target.value || null })}
            className="studio-input w-24"
          />

          <select
            value={sort}
            onChange={(e) => updateParams({ sort: e.target.value === 'newest' ? null : e.target.value })}
            className="studio-input w-auto"
          >
            <option value="newest">Sort: Newest</option>
            <option value="popular">Sort: Popularity</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>

          {!customizableOnly && (
            <label className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-offwhite border border-charcoal/15 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={onlyCustom}
                onChange={(e) => updateParams({ customizable: e.target.checked ? '1' : null })}
                className="accent-burnt"
              />
              Customizable Only
            </label>
          )}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-burnt hover:underline"
            >
              <X className="w-3.5 h-3.5" /> Reset
            </button>
          )}
        </div>
      </div>

      {/* Product Grid / List */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pt-4">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="rounded-2xl bg-offwhite border border-charcoal/10 p-4 space-y-4 animate-pulse">
              <div className="aspect-square bg-cream rounded-xl" />
              <div className="h-5 bg-cream rounded w-3/4" />
              <div className="h-4 bg-cream rounded w-1/2" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="text-center py-20 rounded-3xl bg-offwhite border border-red-200 px-6">
          <h3 className="font-serif text-3xl font-semibold text-charcoal">Could not load creations</h3>
          <p className="text-sm text-warmgray mt-2">{error}</p>
          <button
            type="button"
            onClick={() => setReloadTick((t) => t + 1)}
            className="mt-5 px-6 py-3 rounded-xl bg-burnt hover:bg-burntHover text-ivory text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-2 transition"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Try Again
          </button>
        </div>
      ) : products.length === 0 ? (
        <div className="text-center py-20 rounded-3xl bg-offwhite border border-charcoal/10 px-6">
          <SlidersHorizontal className="w-10 h-10 text-bronze mx-auto mb-3" />
          <h3 className="font-serif text-3xl font-semibold text-charcoal">No matching products found</h3>
          <p className="text-sm text-warmgray mt-2">
            Try clearing a filter or submit a custom request if you have a unique piece in mind.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-5 px-6 py-3 rounded-xl bg-charcoal text-ivory text-xs font-semibold uppercase tracking-wider hover:bg-burnt transition"
          >
            Reset All Filters
          </button>
        </div>
      ) : (
        <>
          {viewMode === 'list' ? (
            <div className="space-y-5 pt-2">
              {products.map((prod) => (
                <ProductCard key={prod.id} product={prod} layout="list" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pt-2">
              {products.map((prod) => (
                <ProductCard key={prod.id} product={prod} layout="grid" />
              ))}
            </div>
          )}

          {pagination.total_pages > 1 && (
            <nav
              aria-label="Catalog pagination"
              className="mt-12 pt-8 border-t border-charcoal/10 flex flex-wrap items-center justify-center gap-2"
            >
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => goToPage(pagination.page - 1)}
                className="inline-flex items-center gap-1 px-4 py-2 rounded-xl border border-charcoal/15 bg-offwhite text-xs font-semibold text-charcoal hover:border-burnt disabled:opacity-40 transition"
              >
                <ChevronLeft className="w-4 h-4" /> Prev
              </button>
              {Array.from({ length: pagination.total_pages }, (_, idx) => idx + 1).map((pageNum) => (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => goToPage(pageNum)}
                  aria-current={pageNum === pagination.page ? 'page' : undefined}
                  className={`min-w-[38px] h-9 px-3 rounded-xl text-xs font-semibold tabular-nums transition ${
                    pageNum === pagination.page
                      ? 'bg-charcoal text-ivory'
                      : 'border border-charcoal/15 bg-offwhite text-charcoal hover:border-burnt'
                  }`}
                >
                  {pageNum}
                </button>
              ))}
              <button
                type="button"
                disabled={pagination.page >= pagination.total_pages}
                onClick={() => goToPage(pagination.page + 1)}
                className="inline-flex items-center gap-1 px-4 py-2 rounded-xl border border-charcoal/15 bg-offwhite text-xs font-semibold text-charcoal hover:border-burnt disabled:opacity-40 transition"
              >
                Next <ChevronRight className="w-4 h-4" />
              </button>
            </nav>
          )}
        </>
      )}
    </div>
  );
};
