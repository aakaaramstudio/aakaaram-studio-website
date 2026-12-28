import React from 'react';
import { SEOHead } from '../components/common/SEOHead';

interface PolicyPageProps {
  kind: 'shipping' | 'return' | 'privacy' | 'terms';
}

const POLICIES: Record<PolicyPageProps['kind'], { title: string; subtitle: string; sections: { heading: string; body: string }[] }> = {
  shipping: {
    title: 'Shipping & Delivery Policy',
    subtitle: 'Pan-India Dispatch from Ahmedabad, Gujarat',
    sections: [
      {
        heading: 'Processing & 3D Printing Lead Time',
        body: 'In-stock items ship within 48 hours. Made-to-order and personalized products are printed specifically for you and generally require 2–6 business days for printing, finishing, and quality inspection before dispatch.',
      },
      {
        heading: 'Transit Time & Tracking',
        body: 'Once dispatched via our tracked courier partners, metro cities typically receive deliveries in 3–5 business days, and rest-of-India PIN codes in 5–8 business days. You can monitor all 9 stages from Order Placed to Delivered on our Track Order page.',
      },
      {
        heading: 'Shipping Rates',
        body: 'Shipping fees and free-shipping thresholds are displayed transparently at cart and checkout. Fragile sculptures and lamps ship in double-cushioned protective packaging.',
      },
    ],
  },
  return: {
    title: 'Return & Refund Policy',
    subtitle: 'Fair Resolution for Damaged or Defective Creations',
    sections: [
      {
        heading: 'Transit Damage Replacement',
        body: 'If your order arrives damaged in transit or has a manufacturing defect, please share an unboxing photo/video within 48 hours of delivery on WhatsApp (+91 91069 92275) or aakaaramstudio@gmail.com. We will print and ship a free replacement promptly.',
      },
      {
        heading: 'Customized & Personalized Products',
        body: 'Because personalized keychains, lithophanes, custom family figurines, and bespoke STL prints are made uniquely to your specifications, they are non-returnable unless damaged on arrival or crafted incorrectly against your approved order.',
      },
      {
        heading: 'Cancellations',
        body: 'Orders may be cancelled before they enter the "Printing in Progress" stage. Once printing has commenced, raw material and machine time are committed.',
      },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    subtitle: 'How Aakaaram Studio Safeguards Your Data & Files',
    sections: [
      {
        heading: 'Information We Collect',
        body: 'We collect only the contact, shipping address, and customization details necessary to manufacture and deliver your order, along with optional account preferences.',
      },
      {
        heading: 'Uploaded Photographs & 3D CAD Files',
        body: 'Reference photos and .STL/.OBJ/.3MF files uploaded for personalized gifts or custom quotes are stored privately on our servers solely for fulfilling your order and are never sold, shared publicly, or redistributed.',
      },
      {
        heading: 'Payments & Security',
        body: 'Online payments (when enabled) are processed securely via Razorpay using server-side signature verification. We never store your card or UPI PIN credentials.',
      },
    ],
  },
  terms: {
    title: 'Terms & Conditions',
    subtitle: 'Studio Terms of Service',
    sections: [
      {
        heading: 'Handcrafted Additive Manufacturing',
        body: '3D-printed products naturally carry subtle, authentic layer textures inherent to additive manufacturing. Slight tonal variations in filament batches make every piece one of a kind.',
      },
      {
        heading: 'Custom Quotations & Intellectual Property',
        body: 'By uploading custom 3D models or artwork, you confirm you hold permission to print those files. Custom quotes remain valid for 14 days from issue.',
      },
      {
        heading: 'Jurisdiction',
        body: 'All transactions are governed by Indian law, with jurisdiction in Ahmedabad, Gujarat, India.',
      },
    ],
  },
};

export const PolicyPage: React.FC<PolicyPageProps> = ({ kind }) => {
  const data = POLICIES[kind];
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 space-y-8">
      <SEOHead title={`${data.title} | Aakaaram Studio`} />
      <div>
        <span className="text-xs font-semibold uppercase tracking-[0.18em] text-burnt">{data.subtitle}</span>
        <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-charcoal mt-1.5">{data.title}</h1>
      </div>

      <div className="studio-card p-6 sm:p-10 space-y-7">
        {data.sections.map((s) => (
          <div key={s.heading} className="space-y-2">
            <h2 className="font-serif text-2xl font-semibold text-charcoal">{s.heading}</h2>
            <p className="text-sm sm:text-base text-warmgray leading-relaxed">{s.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
};
