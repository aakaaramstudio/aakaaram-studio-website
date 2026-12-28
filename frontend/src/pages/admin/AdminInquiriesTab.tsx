import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { apiFetch, formatINR } from '../../api/client';
import { useStore } from '../../context/StoreContext';
import type { CustomInquiry } from '../../types';

export const AdminInquiriesTab: React.FC<{ onChanged?: () => void }> = ({ onChanged }) => {
  const { notify } = useStore();
  const [inquiries, setInquiries] = useState<CustomInquiry[]>([]);
  const [edits, setEdits] = useState<Record<number, { status: string; quoted_amount_inr: string; admin_notes: string }>>({});

  const load = async () => {
    const res = await apiFetch<{ ok: true; inquiries: CustomInquiry[] }>('/admin/inquiries');
    setInquiries(res.inquiries || []);
    const map: typeof edits = {};
    for (const inq of res.inquiries || []) {
      map[inq.id] = {
        status: inq.status,
        quoted_amount_inr: inq.quoted_amount_inr ? String(inq.quoted_amount_inr) : '',
        admin_notes: inq.admin_notes || '',
      };
    }
    setEdits(map);
  };

  useEffect(() => {
    load().catch(console.error);
  }, []);

  const handleSave = async (id: number) => {
    const e = edits[id];
    await apiFetch(`/admin/inquiries/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        status: e.status,
        quoted_amount_inr: e.quoted_amount_inr ? Number(e.quoted_amount_inr) : null,
        admin_notes: e.admin_notes,
      }),
    });
    notify('Inquiry quotation & status updated.');
    await load();
    onChanged?.();
  };

  return (
    <div className="space-y-4">
      {inquiries.length === 0 ? (
        <div className="studio-card p-10 text-center text-sm text-warmgray">No custom product requests received yet.</div>
      ) : (
        inquiries.map((inq) => {
          const st = edits[inq.id] || { status: inq.status, quoted_amount_inr: '', admin_notes: '' };
          return (
            <div key={inq.id} className="studio-card p-6 space-y-4">
              <div className="flex flex-wrap justify-between gap-4 border-b border-charcoal/10 pb-3">
                <div>
                  <div className="text-xs font-semibold text-burnt">{inq.inquiry_number} • {new Date(inq.created_at).toLocaleString('en-IN')}</div>
                  <div className="font-serif text-2xl font-semibold text-charcoal mt-0.5">{inq.name}</div>
                  <div className="text-xs text-warmgray">{inq.phone} • {inq.email}</div>
                </div>
                <div className="text-xs text-warmgray space-y-1 sm:text-right">
                  <div>Material: <strong className="text-charcoal">{inq.material || 'N/A'}</strong> • Qty: <strong className="text-charcoal">{inq.quantity}</strong></div>
                  <div>Dimensions: {inq.dimensions || 'Not specified'} • Color: {inq.color || 'Any'}</div>
                  {inq.budget_inr && <div>Customer Budget: {inq.budget_inr}</div>}
                </div>
              </div>

              <p className="text-sm text-charcoal whitespace-pre-line">{inq.description}</p>
              {inq.instructions && <p className="text-xs text-warmgray">Instructions: {inq.instructions}</p>}

              {inq.files && inq.files.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {inq.files.map((f, idx) => (
                    <a
                      key={idx}
                      href={f.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cream text-xs font-semibold text-charcoal hover:text-burnt"
                    >
                      <Download className="w-3.5 h-3.5" /> {f.original_name}
                    </a>
                  ))}
                </div>
              )}

              <div className="grid sm:grid-cols-12 gap-3 pt-3 border-t border-charcoal/10 items-end">
                <div className="sm:col-span-3">
                  <label className="studio-label">Status</label>
                  <select
                    value={st.status}
                    onChange={(e) => setEdits({ ...edits, [inq.id]: { ...st, status: e.target.value } })}
                    className="studio-input py-2"
                  >
                    {['pending', 'reviewing', 'quoted', 'accepted', 'rejected', 'completed'].map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <label className="studio-label">Quotation (INR ₹)</label>
                  <input
                    type="number"
                    value={st.quoted_amount_inr}
                    onChange={(e) => setEdits({ ...edits, [inq.id]: { ...st, quoted_amount_inr: e.target.value } })}
                    className="studio-input py-2"
                    placeholder={inq.quoted_amount_inr ? formatINR(inq.quoted_amount_inr) : 'Enter quote'}
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="studio-label">Admin Notes</label>
                  <input
                    type="text"
                    value={st.admin_notes}
                    onChange={(e) => setEdits({ ...edits, [inq.id]: { ...st, admin_notes: e.target.value } })}
                    className="studio-input py-2"
                    placeholder="Lead time, print notes..."
                  />
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="button"
                    onClick={() => handleSave(inq.id)}
                    className="w-full py-2.5 rounded-xl bg-charcoal hover:bg-burnt text-ivory text-xs font-semibold transition"
                  >
                    Save Quote
                  </button>
                </div>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
};
