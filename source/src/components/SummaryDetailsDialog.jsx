import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { txsQuery } from '@/lib/periodQueries';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { ChevronRight, ChevronDown } from 'lucide-react';
import { isFutureTransaction } from '@/lib/transactionDates';
import { isSavingsDraw } from '@/lib/savings';

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

function eur(n) {
  return '€' + (n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function SummaryDetailsDialog({ open, onOpenChange, year, title, description, filterFn, totalLabel = 'Total', savingsBreakdown = false }) {
  const { data: allTx = [], isLoading } = useQuery({
    ...txsQuery(0, year),
    enabled: open,
    // Same cache entry as the Dashboard's whole-year view, so opening the dialog
    // reuses data that is already loaded; editing a transaction refreshes it.
  });

  // Upcoming (not yet paid) transactions are not counted in any total, matching the Dashboard cards.
  const all = useMemo(() => allTx.filter((t) => t.status !== 'upcoming'), [allTx]);

  // Savings entries plus, in the savings window, the deducted ones — each row is
  // flagged so the deducted entries can be shown in red.
  const entries = useMemo(() => {
    const list = all.filter((t) => filterFn(t)).map((t) => ({ t, draw: false }));
    if (savingsBreakdown) all.filter(isSavingsDraw).forEach((t) => list.push({ t, draw: true }));
    return list.sort((a, b) => new Date(b.t.date) - new Date(a.t.date));
  }, [all, filterFn, savingsBreakdown]);

  const total = entries.reduce((s, e) => s + (e.draw ? -(e.t.amount || 0) : e.t.amount || 0), 0);
  const savingsAdded = useMemo(
    () => all.filter((t) => (t.main_type || '').toUpperCase().includes('SAVINGS')).reduce((s, t) => s + (t.amount || 0), 0),
    [all]
  );
  const savingsDeducted = useMemo(
    () => all.filter(isSavingsDraw).reduce((s, t) => s + (t.amount || 0), 0),
    [all]
  );

  const byMonth = useMemo(() => {
    const groups = new Map();
    for (let m = 0; m < 12; m++) groups.set(m, { month: m, rows: [], subtotal: 0 });
    for (const entry of entries) {
      const d = entry.t.date ? new Date(entry.t.date) : null;
      const m = d ? d.getMonth() : -1;
      if (!groups.has(m)) groups.set(m, { month: m, rows: [], subtotal: 0 });
      const g = groups.get(m);
      g.rows.push(entry);
      g.subtotal += entry.draw ? -(entry.t.amount || 0) : entry.t.amount || 0;
    }
    return [...groups.values()].sort((a, b) => b.month - a.month);
  }, [entries]);

  const [expanded, setExpanded] = useState(() => new Set());
  const toggle = (m) => setExpanded((prev) => {
    const next = new Set(prev);
    if (next.has(m)) next.delete(m); else next.add(m);
    return next;
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title} — {year}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        {savingsBreakdown ? (
          <div className="rounded-md bg-muted px-3 py-2 mb-3 space-y-1.5">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Savings Added</span>
              <span className="font-medium text-emerald-600">{eur(savingsAdded)}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Savings Deducted</span>
              <span className="font-medium text-rose-600">{eur(savingsDeducted)}</span>
            </div>
            <div className="flex items-center justify-between border-t border-border pt-1.5">
              <span className="text-sm font-medium">{totalLabel}</span>
              <span className="text-lg font-heading font-semibold">{eur(savingsAdded - savingsDeducted)}</span>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between rounded-md bg-muted px-3 py-2 mb-3">
            <span className="text-sm font-medium">{totalLabel}</span>
            <span className="text-lg font-heading font-semibold">{eur(total)}</span>
          </div>
        )}

        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-8 w-full" />
            ))}
          </div>
        ) : entries.length === 0 ? (
          <p className="text-sm text-muted-foreground">No transactions for {year}.</p>
        ) : (
          <div className="space-y-2">
            {byMonth.map((g) => {
              const isCollapsed = !expanded.has(g.month);
              const monthName = g.month >= 0 ? MONTHS[g.month] : 'Unknown';
              return (
                <div key={g.month} className="border rounded-md overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggle(g.month)}
                    className="w-full flex items-center justify-between px-3 py-2 bg-muted/60 hover:bg-muted select-none"
                  >
                    <div className="flex items-center gap-2 text-sm font-medium">
                      {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      {monthName}
                      <span className="text-xs text-muted-foreground">({g.rows.length})</span>
                    </div>
                    <span className="text-sm font-semibold">{eur(g.subtotal)}</span>
                  </button>
                  {!isCollapsed && (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm min-w-[480px]">
                        <thead className="bg-muted/30">
                          <tr className="text-left">
                            <th className="p-2 font-medium">Date</th>
                            <th className="p-2 font-medium text-right">Amount</th>
                            <th className="p-2 font-medium">Description</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {g.rows.map(({ t, draw }) => {
                            const d = t.date ? new Date(t.date) : null;
                            return (
                              <tr key={t.id} className={`hover:bg-muted/50 ${isFutureTransaction(t) ? 'bg-gray-100' : ''}`}>
                                <td className="p-2 whitespace-nowrap">{d ? d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) : ''}</td>
                                <td className={`p-2 text-right font-medium whitespace-nowrap ${draw ? 'text-rose-600' : ''}`}>
                                  {draw ? '−' : ''}{eur(t.amount)}
                                </td>
                                <td className="p-2">
                                  <div className={`font-medium truncate ${draw ? 'text-rose-600' : ''}`}>{t.description || t.subcategory || t.category || '—'}</div>
                                  <div className={`text-xs ${draw ? 'text-rose-500' : 'text-muted-foreground'}`}>
                                    {draw ? 'Deducted · ' : ''}{t.category}{t.subcategory ? ` · ${t.subcategory}` : ''}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}