import React, { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  Menu,
  Search,
  ShoppingBag,
  User as UserIcon,
  X,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';

export const Header: React.FC = () => {
  const { categories, banners, cart, user, setCartDrawerOpen } = useStore();
  const [catOpen, setCatOpen] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const navigate = useNavigate();

  const announcements = banners.filter((b) => b.slot === 'announcement' && b.is_active);

  useEffect(() => {
    if (!searchOpen && !catOpen && !customOpen && !mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setCatOpen(false);
        setCustomOpen(false);
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchOpen, catOpen, customOpen, mobileOpen]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    setSearchOpen(false);
    navigate(q ? `/shop?q=${encodeURIComponent(q)}` : '/shop');
  };

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium transition-colors ${
      isActive ? 'text-burnt' : 'text-charcoal/85 hover:text-burnt'
    }`;

  return (
    <>
      {announcements.length > 0 && (
        <div className="bg-charcoal text-ivory text-xs py-2 px-4 text-center no-print">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>{announcements[0].title}</span>
              {announcements[0].subtitle && (
                <span className="text-ivory/75 hidden sm:inline">• {announcements[0].subtitle}</span>
              )}
            </span>
            {announcements[0].cta_primary_text && announcements[0].cta_primary_link && (
              announcements[0].cta_primary_link.startsWith('http') ? (
                <a
                  href={announcements[0].cta_primary_link}
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-2 font-semibold text-amber-300 hover:text-ivory transition"
                >
                  {announcements[0].cta_primary_text}
                </a>
              ) : (
                <Link
                  to={announcements[0].cta_primary_link}
                  className="underline underline-offset-2 font-semibold text-amber-300 hover:text-ivory transition"
                >
                  {announcements[0].cta_primary_text}
                </Link>
              )
            )}
          </div>
        </div>
      )}
      <header className="sticky top-0 z-40 bg-ivory/95 backdrop-blur-md border-b border-charcoal/10 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-24 sm:h-[104px] flex items-center justify-between gap-4">
          {/* Mobile menu toggle */}
          <button
            type="button"
            aria-label="Open navigation menu"
            onClick={() => setMobileOpen(true)}
            className="lg:hidden p-2 -ml-2 text-charcoal hover:text-burnt transition"
          >
            <Menu className="w-6 h-6" />
          </button>

          {/* Original Untouched Logo (Transparent Background) */}
          <Link to="/" className="flex items-center shrink-0 py-1.5" aria-label="Aakaaram Studio Home">
            <img
              src="/assets/aakaaram-logo.png"
              alt="Aakaaram Studio — 3D Printing Solutions"
              className="h-16 sm:h-20 w-auto object-contain"
            />
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-7">
            <NavLink to="/" className={navClass} end>
              Home
            </NavLink>
            <NavLink to="/shop" className={navClass}>
              Shop
            </NavLink>

            {/* Categories Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => setCatOpen(true)}
              onMouseLeave={() => setCatOpen(false)}
            >
              <button
                type="button"
                aria-expanded={catOpen}
                onClick={() => setCatOpen((v) => !v)}
                className="inline-flex items-center gap-1 text-sm font-medium text-charcoal/85 hover:text-burnt transition-colors py-2"
              >
                Categories <ChevronDown className="w-4 h-4" />
              </button>
              {catOpen && (
                <div className="absolute left-0 top-full pt-2 w-72 z-50">
                  <div className="rounded-2xl bg-offwhite border border-charcoal/10 shadow-studioLg p-3 grid gap-1">
                    {categories.map((cat) => (
                      <Link
                        key={cat.id}
                        to={`/categories/${cat.slug}`}
                        onClick={() => setCatOpen(false)}
                        className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-cream text-sm text-charcoal transition"
                      >
                        {cat.image_url && (
                          <img
                            src={cat.image_url}
                            alt=""
                            className="w-8 h-8 rounded-lg object-cover bg-cream shrink-0"
                          />
                        )}
                        <span className="font-medium">{cat.name}</span>
                      </Link>
                    ))}
                    <Link
                      to="/categories"
                      onClick={() => setCatOpen(false)}
                      className="mt-1 pt-2 border-t border-charcoal/10 text-xs font-semibold uppercase tracking-wider text-burnt px-3 py-1.5"
                    >
                      View All Categories →
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* Customization Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => setCustomOpen(true)}
              onMouseLeave={() => setCustomOpen(false)}
            >
              <button
                type="button"
                onClick={() => setCustomOpen((v) => !v)}
                className="inline-flex items-center gap-1 text-sm font-medium text-charcoal/85 hover:text-burnt transition-colors py-2"
              >
                Customization <ChevronDown className="w-4 h-4" />
              </button>
              {customOpen && (
                <div className="absolute left-0 top-full pt-2 w-64 z-50">
                  <div className="rounded-2xl bg-offwhite border border-charcoal/10 shadow-studioLg p-2.5 grid gap-1">
                    <Link
                      to="/customized-products"
                      onClick={() => setCustomOpen(false)}
                      className="px-3.5 py-2.5 rounded-xl hover:bg-cream transition"
                    >
                      <div className="text-sm font-semibold text-charcoal">Personalized Catalog</div>
                      <div className="text-xs text-warmgray">Customize names, photos & colors</div>
                    </Link>
                    <Link
                      to="/custom-request"
                      onClick={() => setCustomOpen(false)}
                      className="px-3.5 py-2.5 rounded-xl hover:bg-cream transition"
                    >
                      <div className="text-sm font-semibold text-burnt">Upload Your Design</div>
                      <div className="text-xs text-warmgray">STL / OBJ / 3MF custom quote</div>
                    </Link>
                  </div>
                </div>
              )}
            </div>

            <NavLink to="/about" className={navClass}>
              About Us
            </NavLink>
            <NavLink to="/contact" className={navClass}>
              Contact
            </NavLink>
          </nav>

          {/* Utility Icons */}
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              aria-label="Search products"
              onClick={() => setSearchOpen(true)}
              className="p-2.5 rounded-full hover:bg-cream text-charcoal transition"
            >
              <Search className="w-5 h-5" />
            </button>

            {user?.role === 'admin' && (
              <Link
                to="/admin"
                aria-label="Admin Dashboard"
                title="Admin Dashboard"
                className="hidden sm:inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-bronze/15 text-bronze text-xs font-semibold hover:bg-bronze/25 transition"
              >
                <ShieldCheck className="w-3.5 h-3.5" /> Admin
              </Link>
            )}

            <Link
              to="/account"
              aria-label="My Account"
              className="p-2.5 rounded-full hover:bg-cream text-charcoal transition"
            >
              <UserIcon className="w-5 h-5" />
            </Link>

            <button
              type="button"
              aria-label="Open shopping cart"
              onClick={() => setCartDrawerOpen(true)}
              className="relative p-2.5 rounded-full hover:bg-cream text-charcoal transition"
            >
              <ShoppingBag className="w-5 h-5" />
              {cart.summary.item_count > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[20px] h-5 px-1 rounded-full bg-burnt text-ivory text-[11px] font-bold flex items-center justify-center tabular-nums">
                  {cart.summary.item_count}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Search Overlay */}
      {searchOpen && (
        <div className="fixed inset-0 z-50 bg-charcoal/40 backdrop-blur-sm flex items-start justify-center pt-24 px-4">
          <div className="w-full max-w-2xl rounded-2xl bg-offwhite border border-charcoal/10 shadow-studioLg p-6 animate-fade-up">
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-semibold uppercase tracking-[0.15em] text-warmgray">
                Search Aakaaram Studio
              </span>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="p-1.5 rounded-full hover:bg-cream text-warmgray"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSearch} className="flex gap-2">
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search lamps, keychains, Ganesha idols, temples, or custom prints..."
                className="studio-input flex-1"
              />
              <button
                type="submit"
                className="px-6 py-3 rounded-xl bg-burnt hover:bg-burntHover text-ivory text-sm font-semibold transition"
              >
                Search
              </button>
            </form>
            <div className="mt-4 flex flex-wrap gap-2">
              {['Keychain', 'Shadow Lamp', 'Temple', 'Ganesha', 'Lithophane'].map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => {
                    setSearchOpen(false);
                    navigate(`/shop?q=${encodeURIComponent(term)}`);
                  }}
                  className="px-3 py-1 rounded-full bg-cream text-xs font-medium text-charcoal hover:bg-beige transition"
                >
                  {term}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Menu Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-charcoal/40" onClick={() => setMobileOpen(false)} />
          <div className="relative w-80 max-w-[85vw] bg-ivory h-full shadow-studioLg p-6 overflow-y-auto flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-5 border-b border-charcoal/10">
                <img
                  src="/assets/aakaaram-logo.png"
                  alt="Aakaaram Studio"
                  className="h-14 w-auto object-contain"
                />
                <button type="button" onClick={() => setMobileOpen(false)} className="p-2 text-charcoal">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="mt-6 flex flex-col gap-3 text-base font-medium">
                <Link to="/" onClick={() => setMobileOpen(false)} className="py-1.5">Home</Link>
                <Link to="/shop" onClick={() => setMobileOpen(false)} className="py-1.5">Shop All Products</Link>
                <Link to="/categories" onClick={() => setMobileOpen(false)} className="py-1.5">Categories</Link>
                <Link to="/customized-products" onClick={() => setMobileOpen(false)} className="py-1.5">Customized Products</Link>
                <Link to="/custom-request" onClick={() => setMobileOpen(false)} className="py-1.5 text-burnt font-semibold">Upload Your Design</Link>
                <Link to="/track-order" onClick={() => setMobileOpen(false)} className="py-1.5">Track Order</Link>
                <Link to="/about" onClick={() => setMobileOpen(false)} className="py-1.5">About Us</Link>
                <Link to="/contact" onClick={() => setMobileOpen(false)} className="py-1.5">Contact Us</Link>
                <Link to="/account" onClick={() => setMobileOpen(false)} className="py-1.5">My Account</Link>
                {user?.role === 'admin' && (
                  <Link to="/admin" onClick={() => setMobileOpen(false)} className="py-1.5 text-bronze font-semibold">Admin Dashboard</Link>
                )}
              </div>
            </div>
            <div className="pt-6 border-t border-charcoal/10 text-xs text-warmgray space-y-1">
              <div>Ahmedabad, Gujarat, India</div>
              <div>+91 91069 92275</div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
