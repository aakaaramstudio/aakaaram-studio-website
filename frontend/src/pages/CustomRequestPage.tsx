import React, { useEffect, useState } from 'react';
import { CheckCircle2, FileText, Loader2, MessageCircle, Trash2, UploadCloud } from 'lucide-react';
import { apiFetch, uploadFile } from '../api/client';
import { SEOHead } from '../components/common/SEOHead';
import { useStore } from '../context/StoreContext';
import type { UploadedFileMeta } from '../types';

export const CustomRequestPage: React.FC = () => {
  const { user, settings, notify } = useStore();
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [email, setEmail] = useState(user?.email || '');

  useEffect(() => {
    if (user) {
      setName((v) => v || user.name);
      setPhone((v) => v || user.phone || '');
      setEmail((v) => v || user.email);
    }
  }, [user]);
  const [description, setDescription] = useState('');
  const [dimensions, setDimensions] = useState('');
  const [material, setMaterial] = useState('PLA+');
  const [color, setColor] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [budget, setBudget] = useState('');
  const [instructions, setInstructions] = useState('');
  const [files, setFiles] = useState<UploadedFileMeta[]>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedInq, setSubmittedInq] = useState<{ inquiry_number: string; message: string } | null>(null);

  const handleFileUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploading(true);
    try {
      const next: UploadedFileMeta[] = [];
      for (const f of Array.from(fileList)) {
        const uploaded = await uploadFile('/uploads/inquiry', f);
        next.push(uploaded);
      }
      setFiles((prev) => [...prev, ...next]);
      notify(`${next.length} file(s) attached.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'File upload failed.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch<{ ok: true; inquiry: { inquiry_number: string; message: string } }>('/inquiries', {
        method: 'POST',
        body: JSON.stringify({
          name,
          phone,
          email,
          description,
          dimensions,
          material,
          color,
          quantity,
          budget_inr: budget,
          instructions,
          files,
        }),
      });
      setSubmittedInq(res.inquiry);
      notify('Custom 3D request submitted!');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to submit request.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const whatsapp = (settings?.general?.whatsapp || '919106992275').replace(/\D+/g, '') || '919106992275';

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
      <SEOHead
        title="Custom 3D Printing Request | Imagine It. We'll Print It. — Aakaaram Studio"
        description="Upload STL, OBJ, 3MF files or reference photographs to request a custom 3D-printed product quotation from Aakaaram Studio India."
        canonicalPath="/custom-request"
      />

      <div className="text-center max-w-2xl mx-auto mb-12 space-y-3">
        <span className="text-xs font-semibold uppercase tracking-[0.18em] text-burnt">Bespoke Manufacturing</span>
        <h1 className="font-serif text-4xl sm:text-6xl font-semibold text-charcoal">
          Imagine It. We'll Print It.
        </h1>
        <p className="text-base text-warmgray leading-relaxed">
          Have a custom prototype, architectural model, personalized gift concept, or STL/OBJ/3MF file? Share your brief and we will evaluate tolerances, material choice, and send you a transparent quotation.
        </p>
      </div>

      {submittedInq ? (
        <div className="studio-card p-8 sm:p-12 text-center space-y-5 max-w-2xl mx-auto">
          <div className="w-16 h-16 rounded-full bg-emerald-900/10 text-emerald-800 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-bronze">
            Quotation Request Logged
          </div>
          <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-charcoal">
            Inquiry ID: {submittedInq.inquiry_number}
          </h2>
          <p className="text-sm text-warmgray leading-relaxed">{submittedInq.message}</p>
          <div className="pt-4 flex flex-wrap justify-center gap-3">
            <a
              href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(
                `Hello Aakaaram Studio! I just submitted Custom Inquiry ${submittedInq.inquiry_number}.`
              )}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-800 text-ivory text-sm font-semibold hover:bg-emerald-900 transition"
            >
              <MessageCircle className="w-4 h-4" /> Discuss on WhatsApp
            </a>
            <button
              type="button"
              onClick={() => {
                setSubmittedInq(null);
                setDescription('');
                setFiles([]);
              }}
              className="px-6 py-3 rounded-xl border border-charcoal/20 text-sm font-semibold text-charcoal hover:border-charcoal transition"
            >
              Submit Another Request
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="studio-card p-6 sm:p-10 space-y-6">
          <div className="grid sm:grid-cols-3 gap-5">
            <div>
              <label className="studio-label">Full Name *</label>
              <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className="studio-input" placeholder="Your name" />
            </div>
            <div>
              <label className="studio-label">Mobile / WhatsApp *</label>
              <input type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} className="studio-input" placeholder="+91 98765 43210" />
            </div>
            <div>
              <label className="studio-label">Email Address *</label>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="studio-input" placeholder="you@example.com" />
            </div>
          </div>

          <div>
            <label className="studio-label">Describe Your Idea or Project *</label>
            <textarea
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="studio-input"
              placeholder="Tell us what you want to create, how it will be used, and any critical details..."
            />
          </div>

          {/* File Upload Dropzone */}
          <div>
            <label className="studio-label">Upload Reference Images or 3D Files (STL, OBJ, 3MF, PDF, JPG, PNG, WebP)</label>
            <label className="mt-1 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-charcoal/20 bg-cream/40 hover:bg-cream/70 p-8 cursor-pointer transition text-center">
              {uploading ? (
                <Loader2 className="w-8 h-8 text-burnt animate-spin mb-2" />
              ) : (
                <UploadCloud className="w-8 h-8 text-bronze mb-2" />
              )}
              <span className="text-sm font-semibold text-charcoal">
                {uploading ? 'Uploading files securely...' : 'Click to attach STL / OBJ / 3MF or reference photos'}
              </span>
              <span className="text-xs text-warmgray mt-1">Up to 10 MB per image, 25 MB per 3D CAD file</span>
              <input
                type="file"
                multiple
                accept=".stl,.obj,.3mf,.pdf,.svg,.jpg,.jpeg,.png,.webp"
                onChange={(e) => handleFileUpload(e.target.files)}
                className="hidden"
              />
            </label>

            {files.length > 0 && (
              <div className="mt-3 grid sm:grid-cols-2 gap-2.5">
                {files.map((f, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-ivory border border-charcoal/10 text-xs">
                    <span className="flex items-center gap-2 truncate font-medium text-charcoal">
                      <FileText className="w-4 h-4 text-burnt shrink-0" />
                      <span className="truncate">{f.original_name}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-warmgray hover:text-red-700"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div>
              <label className="studio-label">Desired Dimensions</label>
              <input
                type="text"
                value={dimensions}
                onChange={(e) => setDimensions(e.target.value)}
                className="studio-input"
                placeholder="e.g. 15 × 10 × 12 cm"
              />
            </div>
            <div>
              <label className="studio-label">Preferred Material</label>
              <select value={material} onChange={(e) => setMaterial(e.target.value)} className="studio-input">
                <option value="PLA+">PLA+ (Décor & Gifts)</option>
                <option value="PETG">PETG (Durable / Functional)</option>
                <option value="ABS">ABS (Heat / Mechanical)</option>
                <option value="TPU">TPU (Flexible)</option>
                <option value="Silk / Matte PLA">Silk / Marble / Bronze PLA</option>
                <option value="Resin">High-Detail Resin</option>
                <option value="Guide Me">Not sure — advise me</option>
              </select>
            </div>
            <div>
              <label className="studio-label">Preferred Color</label>
              <input
                type="text"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="studio-input"
                placeholder="e.g. Matte Ivory / Bronze"
              />
            </div>
            <div>
              <label className="studio-label">Quantity</label>
              <input
                type="number"
                min={1}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                className="studio-input"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-5">
            <div>
              <label className="studio-label">Estimated Budget (INR ₹, Optional)</label>
              <input
                type="text"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                className="studio-input"
                placeholder="e.g. ₹1,500 – ₹3,000"
              />
            </div>
            <div>
              <label className="studio-label">Additional Instructions</label>
              <input
                type="text"
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                className="studio-input"
                placeholder="Deadline, finish, gift box, mounting holes..."
              />
            </div>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-charcoal/10">
            <p className="text-xs text-warmgray">
              Custom requests are quotation-based. No payment is charged until you approve our quote.
            </p>
            <button
              type="submit"
              disabled={submitting || uploading}
              className="w-full sm:w-auto px-8 py-4 rounded-xl bg-burnt hover:bg-burntHover disabled:opacity-50 text-ivory text-sm font-semibold transition shadow-studio"
            >
              {submitting ? 'Submitting Request...' : 'Request Custom Quotation'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
