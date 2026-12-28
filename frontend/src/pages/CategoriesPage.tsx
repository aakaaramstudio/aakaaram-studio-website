import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { SEOHead } from '../components/common/SEOHead';
import { useStore } from '../context/StoreContext';

export const CategoriesPage: React.FC = () => {
  const { categories } = useStore();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
      <SEOHead
        title="Product Categories | Aakaaram Studio"
        description="Explore all 3D-printed product categories at Aakaaram Studio: Home Décor, Miniatures, Personalized Gifts, Religious Articles, Shadow Lamps & more."
        canonicalPath="/categories"
      />
      <div className="max-w-2xl mb-12">
        <span className="text-xs font-semibold uppercase tracking-[0.18em] text-burnt">Collections</span>
        <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-charcoal mt-1.5">
          Explore by Category
        </h1>
        <p className="text-base text-warmgray mt-3">
          From architectural ambient lighting to thoughtful personalized keepsakes, browse every creation line crafted in our Ahmedabad studio.
        </p>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {categories.map((cat) => (
          <Link
            key={cat.id}
            to={`/categories/${cat.slug}`}
            className="studio-card group overflow-hidden flex flex-col"
          >
            <div className="aspect-[16/10] bg-cream overflow-hidden">
              <img
                src={cat.image_url || '/assets/images/prod-showpiece.jpg'}
                alt={cat.name}
                loading="lazy"
                className="w-full h-full object-cover transition-transform duration-500 ease-studio group-hover:scale-105"
              />
            </div>
            <div className="p-6 flex-1 flex flex-col justify-between">
              <div>
                <h2 className="font-serif text-2xl font-semibold text-charcoal group-hover:text-burnt transition-colors">
                  {cat.name}
                </h2>
                {cat.description && (
                  <p className="text-sm text-warmgray mt-2 leading-relaxed">{cat.description}</p>
                )}
              </div>
              <div className="mt-5 pt-4 border-t border-charcoal/10 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-burnt">
                <span>
                  {typeof cat.product_count === 'number' ? `Explore ${cat.product_count} Creations` : 'Browse Collection'}
                </span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
};
