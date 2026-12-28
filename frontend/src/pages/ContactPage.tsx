import React, { useState } from 'react';
import { Instagram, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { apiFetch } from '../api/client';
import { SEOHead } from '../components/common/SEOHead';
import { useStore } from '../context/StoreContext';

export const ContactPage: React.FC = () => {
  const { settings, notify } = useStore();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  const general = settings?.general;
  const contactEmail = general?.email || 'aakaaramstudio@gmail.com';
  const contactPhone = general?.phone || '+91 91069 92275';
  const whatsapp = (general?.whatsapp || '919106992275').replace(/\D+/g, '') || '919106992275';
  const instaUrl = general?.instagram_url || 'https://www.instagram.com/aakaaram_studio/';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      const res = await apiFetch<{ ok: true; message: string }>('/contact', {
        method: 'POST',
        body: JSON.stringify({ name, email, phone, subject, message }),
      });
      notify(res.message);
      setName('');
      setEmail('');
      setPhone('');
      setSubject('');
      setMessage('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to send message.', 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
      <SEOHead
        title="Contact Us | Aakaaram Studio — Ahmedabad, Gujarat"
        description="Get in touch with Aakaaram Studio for 3D-printed product inquiries, bulk gifting, or custom manufacturing in Ahmedabad, India."
        canonicalPath="/contact"
      />

      <div className="max-w-2xl mb-12">
        <span className="text-xs font-semibold uppercase tracking-[0.18em] text-burnt">Get In Touch</span>
        <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-charcoal mt-1.5">Contact Aakaaram Studio</h1>
        <p className="text-base text-warmgray mt-3">
          Questions about customization, bulk gifting, shipping timelines, or a custom 3D project? Reach our Ahmedabad studio directly.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-10">
        <div className="lg:col-span-5 space-y-5">
          <div className="studio-card p-6 space-y-5">
            <div className="flex items-start gap-3.5">
              <Mail className="w-5 h-5 text-burnt mt-0.5 shrink-0" />
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-warmgray">Email</div>
                <a href={`mailto:${contactEmail}`} className="text-base font-medium text-charcoal hover:text-burnt">
                  {contactEmail}
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <Phone className="w-5 h-5 text-burnt mt-0.5 shrink-0" />
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-warmgray">Phone / WhatsApp</div>
                <a href={`tel:${contactPhone.replace(/\s+/g, '')}`} className="text-base font-medium text-charcoal hover:text-burnt">
                  {contactPhone}
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <MapPin className="w-5 h-5 text-burnt mt-0.5 shrink-0" />
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-warmgray">Studio Location</div>
                <div className="text-base font-medium text-charcoal">{general?.location || 'Ahmedabad, Gujarat, India'}</div>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <Instagram className="w-5 h-5 text-burnt mt-0.5 shrink-0" />
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-warmgray">Instagram</div>
                <a href={instaUrl} target="_blank" rel="noreferrer" className="text-base font-medium text-charcoal hover:text-burnt">
                  {general?.instagram_handle || '@aakaaram_studio'}
                </a>
              </div>
            </div>

            <a
              href={`https://wa.me/${whatsapp}?text=${encodeURIComponent('Hello Aakaaram Studio! I would like to connect regarding an inquiry.')}`}
              target="_blank"
              rel="noreferrer"
              className="w-full py-3.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-ivory text-sm font-semibold inline-flex items-center justify-center gap-2 transition"
            >
              <MessageCircle className="w-4 h-4" /> Message on WhatsApp
            </a>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="lg:col-span-7 studio-card p-6 sm:p-8 space-y-5">
          <h2 className="font-serif text-3xl font-semibold text-charcoal">Send a Message</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="studio-label">Your Name *</label>
              <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className="studio-input" />
            </div>
            <div>
              <label className="studio-label">Email Address *</label>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="studio-input" />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="studio-label">Mobile Number</label>
              <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="studio-input" />
            </div>
            <div>
              <label className="studio-label">Subject</label>
              <input type="text" value={subject} onChange={(e) => setSubject(e.target.value)} className="studio-input" placeholder="Bulk order, product query..." />
            </div>
          </div>
          <div>
            <label className="studio-label">Message *</label>
            <textarea rows={5} required value={message} onChange={(e) => setMessage(e.target.value)} className="studio-input" />
          </div>
          <button
            type="submit"
            disabled={sending}
            className="px-8 py-3.5 rounded-xl bg-burnt hover:bg-burntHover disabled:opacity-50 text-ivory text-sm font-semibold transition"
          >
            {sending ? 'Sending...' : 'Send Message'}
          </button>
        </form>
      </div>
    </div>
  );
};
