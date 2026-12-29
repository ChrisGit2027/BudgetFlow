import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

function eur(n) {
  const value = Math.abs(Number(n) || 0);
  const sign = (Number(n) || 0) < 0 ? '-' : '';
  return sign + '€' + value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// Stored dates are YYYY-MM-DD; shown as DD/MM/YYYY, built from the parts so no
// timezone shift can move the day.
export function formatDate(value) {
  const [y, m, d] = (value || '').split('-').map(Number);
  if (!y || !m || !d) return value || 'No date';
  return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
}

// One day of the history: closed until tapped, then lists the expenses made that
// day. The day's figures are passed in, recalculated from those same transactions.
export default function DailyBudgetGroup({ date, budget, spent, balance, txs = [] }) {
  const [open, setOpen] = useState(false);
  const negative = (balance || 0) < 0;
  const hasBudget = budget != null;

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full flex items-center gap-3 px-3 py-3 text-left select-none active:bg-slate-50"
      >
        <ChevronDown className={cn('w-4 h-4 shrink-0 text-muted-foreground transition-transform', !open && '-rotate-90')} />
        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium truncate">{formatDate(date)}</div>
          <div className="text-[11px] text-muted-foreground mt-0.5">
            {hasBudget ? `${eur(budget)} budget − ${eur(spent)} spent` : `${eur(spent)} spent`}
            {txs.length > 1 ? ` · ${txs.length} transactions` : ''}
          </div>
        </div>
        <div className={cn('text-sm font-semibold whitespace-nowrap', negative ? 'text-rose-600' : 'text-emerald-600')}>
          {hasBudget ? eur(balance) : '—'}
        </div>
      </button>

      {open && (
        <div className="bg-slate-50/70 border-t border-slate-100">
          {txs.length === 0 ? (
            <p className="pl-10 pr-3 py-2 text-[12px] text-muted-foreground">No variable spending on this day.</p>
          ) : (
            txs.map((t) => {
              const title = t.description || t.subcategory || t.category || 'Expense';
              const meta = [t.category, t.subcategory].filter(Boolean).join(' · ');
              return (
                <div key={t.id} className="flex items-center gap-3 pl-10 pr-3 py-2">
                  <div className="min-w-0 flex-1 text-[12px] text-slate-700">
                    <div className="truncate">{title}</div>
                    {meta && meta !== title && (
                      <div className="text-[11px] text-muted-foreground truncate">{meta}</div>
                    )}
                  </div>
                  <div className="text-[12px] font-medium tabular-nums whitespace-nowrap text-rose-600">
                    {eur(t.amount)}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}