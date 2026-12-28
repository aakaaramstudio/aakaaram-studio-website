import React from 'react';
import { Check, Printer, PackageCheck, Truck, Home as HomeIcon, ClipboardCheck, ShieldCheck, Box, Clock } from 'lucide-react';
import type { OrderStage } from '../../types';

const STAGE_META: { key: OrderStage; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: 'order_placed', label: 'Order Placed', icon: ClipboardCheck },
  { key: 'payment_confirmed', label: 'Payment Confirmed', icon: ShieldCheck },
  { key: 'processing', label: 'Processing', icon: Clock },
  { key: 'printing_in_progress', label: 'Printing in Progress', icon: Printer },
  { key: 'quality_check', label: 'Quality Check', icon: Check },
  { key: 'packed', label: 'Packed', icon: Box },
  { key: 'shipped', label: 'Shipped', icon: Truck },
  { key: 'out_for_delivery', label: 'Out for Delivery', icon: PackageCheck },
  { key: 'delivered', label: 'Delivered', icon: HomeIcon },
];

export const OrderTimeline: React.FC<{
  currentStatus: OrderStage;
  history?: { status: string; note?: string; created_at: string }[];
}> = ({ currentStatus, history = [] }) => {
  if (currentStatus === 'cancelled') {
    return (
      <div className="rounded-2xl bg-red-50 border border-red-200 p-5 text-sm text-red-900">
        This order has been marked as <strong>Cancelled</strong>. Please contact Aakaaram Studio if you need assistance.
      </div>
    );
  }

  const activeIdx = Math.max(
    0,
    STAGE_META.findIndex((s) => s.key === currentStatus)
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-9 gap-3">
        {STAGE_META.map((stage, idx) => {
          const done = idx < activeIdx;
          const current = idx === activeIdx;
          const Icon = stage.icon;
          const histEntry = history.find((h) => h.status === stage.key);

          return (
            <div
              key={stage.key}
              className={`rounded-2xl p-3.5 border transition flex sm:flex-col items-center sm:items-start gap-3 sm:gap-2 ${
                current
                  ? 'bg-burnt/10 border-burnt text-charcoal shadow-sm'
                  : done
                  ? 'bg-offwhite border-emerald-800/30 text-charcoal'
                  : 'bg-cream/50 border-charcoal/10 text-warmgray/70'
              }`}
            >
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                  current
                    ? 'bg-burnt text-ivory'
                    : done
                    ? 'bg-emerald-800 text-ivory'
                    : 'bg-beige text-warmgray'
                }`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold leading-tight">{stage.label}</div>
                {histEntry && (
                  <div className="text-[10px] text-warmgray mt-1">
                    {new Date(histEntry.created_at).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                    })}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {history.length > 0 && (
        <div className="rounded-2xl bg-offwhite border border-charcoal/10 p-5">
          <h4 className="text-xs font-semibold uppercase tracking-[0.14em] text-warmgray mb-3">
            Production & Dispatch Log
          </h4>
          <div className="space-y-3">
            {history.map((h, i) => (
              <div key={i} className="flex items-start justify-between gap-4 text-xs border-b border-charcoal/5 pb-2.5 last:border-0 last:pb-0">
                <div>
                  <span className="font-semibold text-charcoal capitalize">
                    {h.status.replace(/_/g, ' ')}
                  </span>
                  {h.note && <p className="text-warmgray mt-0.5">{h.note}</p>}
                </div>
                <span className="text-warmgray shrink-0 tabular-nums">
                  {new Date(h.created_at).toLocaleString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
