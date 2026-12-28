import React from 'react';
import { Link } from 'react-router-dom';
import { Layers, Sparkles, Printer, ArrowRight } from 'lucide-react';
import { SEOHead } from '../components/common/SEOHead';

export const AboutPage: React.FC = () => {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 space-y-16">
      <SEOHead
        title="About Us | Aakaaram Studio — 3D Printing Studio India"
        description="Learn about Aakaaram Studio in Ahmedabad, Gujarat—transforming digital ideas into precision 3D-printed home décor, miniatures, and personalized gifts."
        canonicalPath="/about"
      />

      <div className="grid lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-6 space-y-5">
          <span className="text-xs font-semibold uppercase tracking-[0.18em] text-burnt">Our Story</span>
          <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-charcoal leading-tight">
            Where Digital Geometry Meets Tactile Craft.
          </h1>
          <p className="text-base text-warmgray leading-relaxed">
            Founded in Ahmedabad, Gujarat, <strong>Aakaaram Studio</strong> takes its name from the Sanskrit word <em>Aakaaram</em> — meaning form, shape, and visible expression.
          </p>
          <p className="text-base text-warmgray leading-relaxed">
            We believe objects in your home and the gifts you share should carry intention and individuality. Using industrial-precision additive manufacturing, eco-conscious plant-based PLA+ polymers, and warm architectural aesthetics, we bring personalized creations from screen to physical reality.
          </p>
          <div className="pt-2 flex flex-wrap gap-3">
            <Link
              to="/shop"
              className="inline-flex items-center gap-2 rounded-xl bg-charcoal hover:bg-burnt text-ivory px-6 py-3.5 text-sm font-semibold transition"
            >
              Explore Creations <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/custom-request"
              className="inline-flex items-center gap-2 rounded-xl border border-charcoal/20 hover:border-burnt hover:text-burnt px-6 py-3.5 text-sm font-semibold transition"
            >
              Start Custom Project
            </Link>
          </div>
        </div>
        <div className="lg:col-span-6 rounded-3xl overflow-hidden shadow-studioLg border border-charcoal/10 bg-cream">
          <img
            src="/assets/images/custom-banner.jpg"
            alt="Aakaaram Studio 3D printing workbench"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        {[
          {
            icon: Printer,
            title: 'Calibrated Precision',
            desc: 'Every part is sliced for structural integrity and printed at 0.08–0.16 mm resolution before manual finishing.',
          },
          {
            icon: Layers,
            title: 'Thoughtful Materials',
            desc: 'We work primarily with plant-derived PLA+, heat-tolerant PETG, bronze-infused composites, and engineering polymers.',
          },
          {
            icon: Sparkles,
            title: 'Personal by Design',
            desc: 'From engraved heritage temples and lithophanes to bespoke corporate gifts, every order is crafted to order.',
          },
        ].map((card) => (
          <div key={card.title} className="studio-card p-7 space-y-3">
            <card.icon className="w-7 h-7 text-burnt" />
            <h2 className="font-serif text-2xl font-semibold text-charcoal">{card.title}</h2>
            <p className="text-sm text-warmgray leading-relaxed">{card.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
};
