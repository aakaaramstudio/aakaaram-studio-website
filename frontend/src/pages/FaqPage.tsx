import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { SEOHead } from '../components/common/SEOHead';

const FAQS = [
  {
    q: 'What materials do you use for 3D printing?',
    a: 'We primarily craft décor, lamps, and gifts in eco-conscious plant-based PLA+ and specialty silk/marble/bronze filaments. For functional or heat-exposed parts, we offer PETG, ABS, TPU, and high-detail resin.',
  },
  {
    q: 'How long does it take to print and deliver a customized order?',
    a: 'Standard catalog items ship within 2–3 business days. Personalized pieces typically require 3–6 business days for 3D printing, finishing, and quality inspection, followed by 4–7 days of tracked pan-India courier delivery.',
  },
  {
    q: 'Can I upload my own STL, OBJ, or 3MF file or just share a reference image?',
    a: 'Both! On our Upload Your Design page ("Imagine It. We\'ll Print It."), you can attach 3D CAD files (.stl, .obj, .3mf) or simply share sketches, photographs, and desired dimensions for a custom studio quotation.',
  },
  {
    q: 'How do I care for 3D-printed lamps, idols, and home décor?',
    a: 'Keep PLA+ pieces indoors away from direct harsh afternoon sunlight or high heat (>55°C). Dust gently with a dry microfiber cloth. All our lamps ship with cool-running LED modules.',
  },
  {
    q: 'Do you accept bulk corporate or wedding return-gift orders?',
    a: 'Yes! We offer custom branding, name personalization, and volume pricing for corporate welcome kits, studio events, and family celebrations. Reach us via Contact Us or WhatsApp (+91 91069 92275).',
  },
];

export const FaqPage: React.FC = () => {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
      <SEOHead title="FAQs | Aakaaram Studio" canonicalPath="/faqs" />
      <span className="text-xs font-semibold uppercase tracking-[0.18em] text-burnt">Help Center</span>
      <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-charcoal mt-1.5 mb-10">
        Frequently Asked Questions
      </h1>

      <div className="space-y-3">
        {FAQS.map((item, i) => {
          const open = openIdx === i;
          return (
            <div key={i} className="studio-card overflow-hidden">
              <button
                type="button"
                onClick={() => setOpenIdx(open ? null : i)}
                className="w-full px-6 py-5 text-left flex items-center justify-between gap-4"
              >
                <span className="font-serif text-xl font-semibold text-charcoal">{item.q}</span>
                <ChevronDown className={`w-5 h-5 text-burnt shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
              </button>
              {open && (
                <div className="px-6 pb-5 text-sm text-warmgray leading-relaxed border-t border-charcoal/5 pt-4">
                  {item.a}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
