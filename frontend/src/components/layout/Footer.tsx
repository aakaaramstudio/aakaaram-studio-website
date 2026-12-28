import React from 'react';
import { Link } from 'react-router-dom';
import { Instagram, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { useStore } from '../../context/StoreContext';

export const Footer: React.FC = () => {
  const { categories, settings } = useStore();
  const general = settings?.general;

  const phone = general?.phone || '+91 91069 92275';
  const email = general?.email || 'aakaaramstudio@gmail.com';
  const whatsapp = (general?.whatsapp || '919106992275').replace(/\D+/g, '') || '919106992275';
  const instagramHandle = general?.instagram_handle || '@aakaaram_studio';
  const instagramUrl = general?.instagram_url || 'https://www.instagram.com/aakaaram_studio/';
  const location = general?.location || 'Ahmedabad, Gujarat, India';

  return (
    <footer className="bg-cream border-t border-charcoal/10 pt-16 pb-10 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 pb-12 border-b border-charcoal/10">
          {/* Brand */}
          <div className="space-y-4">
            <Link to="/" className="inline-block">
              <img
                src="/assets/aakaaram-logo.png"
                alt="Aakaaram Studio"
                className="h-20 sm:h-24 w-auto object-contain"
              />
            </Link>
            <p className="text-sm text-warmgray leading-relaxed">
              {general?.tagline || 'Turning Imagination Into Reality.'} Precision 3D-printed home décor,
              personalized gifts, artistic miniatures, and bespoke prototypes crafted in Ahmedabad, India.
            </p>
            <div className="flex items-center gap-3 pt-1">
              <a
                href={instagramUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-offwhite border border-charcoal/10 text-xs font-semibold text-charcoal hover:border-burnt hover:text-burnt transition"
              >
                <Instagram className="w-4 h-4" /> {instagramHandle}
              </a>
              <a
                href={`https://wa.me/${whatsapp}?text=${encodeURIComponent('Hello Aakaaram Studio! I would like to inquire about a 3D printed product.')}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-900 text-ivory text-xs font-semibold hover:bg-emerald-800 transition"
              >
                <MessageCircle className="w-4 h-4" /> WhatsApp
              </a>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-[0.16em] text-charcoal mb-4">Quick Links</h4>
            <ul className="space-y-2.5 text-sm text-warmgray">
              <li><Link to="/" className="hover:text-burnt transition">Home</Link></li>
              <li><Link to="/shop" className="hover:text-burnt transition">Shop All Products</Link></li>
              <li><Link to="/customized-products" className="hover:text-burnt transition">Customized Products</Link></li>
              <li><Link to="/custom-request" className="hover:text-burnt transition">Upload Your Design</Link></li>
              <li><Link to="/track-order" className="hover:text-burnt transition">Track Your Order</Link></li>
              <li><Link to="/about" className="hover:text-burnt transition">About Us</Link></li>
              <li><Link to="/faqs" className="hover:text-burnt transition">FAQs</Link></li>
            </ul>
          </div>

          {/* Categories */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-[0.16em] text-charcoal mb-4">Categories</h4>
            <ul className="space-y-2.5 text-sm text-warmgray">
              {categories.slice(0, 8).map((c) => (
                <li key={c.id}>
                  <Link to={`/categories/${c.slug}`} className="hover:text-burnt transition">
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact & Policies */}
          <div className="space-y-6">
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-[0.16em] text-charcoal mb-4">Studio Contact</h4>
              <ul className="space-y-2.5 text-sm text-warmgray">
                <li className="flex items-start gap-2.5">
                  <Mail className="w-4 h-4 text-burnt shrink-0 mt-0.5" />
                  <a href={`mailto:${email}`} className="hover:text-burnt transition">{email}</a>
                </li>
                <li className="flex items-start gap-2.5">
                  <Phone className="w-4 h-4 text-burnt shrink-0 mt-0.5" />
                  <a href={`tel:${phone.replace(/\s+/g, '')}`} className="hover:text-burnt transition">{phone}</a>
                </li>
                <li className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-burnt shrink-0 mt-0.5" />
                  <span>{location}</span>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-[0.16em] text-charcoal mb-3">Policies</h4>
              <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-warmgray">
                <li><Link to="/shipping-policy" className="hover:text-burnt transition">Shipping Policy</Link></li>
                <li><Link to="/return-policy" className="hover:text-burnt transition">Return & Refund</Link></li>
                <li><Link to="/privacy-policy" className="hover:text-burnt transition">Privacy Policy</Link></li>
                <li><Link to="/terms" className="hover:text-burnt transition">Terms & Conditions</Link></li>
              </ul>
            </div>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-warmgray">
          <p>© {new Date().getFullYear()} Aakaaram Studio. All rights reserved. Designed & 3D Printed in India.</p>
          <p>Currency: INR (₹) • Made in Ahmedabad, Gujarat</p>
        </div>
      </div>
    </footer>
  );
};
