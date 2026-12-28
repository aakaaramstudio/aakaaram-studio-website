import React from 'react';
import { useLocation } from 'react-router-dom';
import { MessageCircle } from 'lucide-react';
import { useStore } from '../../context/StoreContext';

export const WhatsAppFloat: React.FC = () => {
  const { settings } = useStore();
  const location = useLocation();

  if (location.pathname.startsWith('/admin')) {
    return null;
  }

  const whatsapp = (settings?.general?.whatsapp || '919106992275').replace(/\D+/g, '') || '919106992275';

  let contextText = 'Hello Aakaaram Studio! I have a question about your 3D-printed creations.';
  if (location.pathname.startsWith('/product/')) {
    const slug = decodeURIComponent(location.pathname.replace('/product/', ''));
    contextText = `Hello Aakaaram Studio! I'm interested in "${slug.replace(/-/g, ' ')}" (${window.location.href}). Could you share more details?`;
  } else if (location.pathname.startsWith('/custom-request')) {
    contextText = 'Hello Aakaaram Studio! I would like to discuss a custom 3D printing project / quotation.';
  } else if (location.pathname.startsWith('/track-order')) {
    contextText = 'Hello Aakaaram Studio! I need assistance tracking my order.';
  }

  return (
    <a
      href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(contextText)}`}
      target="_blank"
      rel="noreferrer"
      aria-label="Chat with Aakaaram Studio on WhatsApp"
      className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2.5 rounded-full bg-emerald-800 hover:bg-emerald-900 text-ivory px-4 py-3 shadow-studioLg transition-transform duration-300 hover:-translate-y-0.5 no-print"
    >
      <MessageCircle className="w-5 h-5" />
      <span className="hidden sm:inline text-xs font-semibold tracking-wide">Chat on WhatsApp</span>
    </a>
  );
};
