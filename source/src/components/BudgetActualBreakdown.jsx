import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

function eur(n) {
  return '€' + (n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function shortDate(date) {
  if (!date) return '';
  return new Date(date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
}

// Grouped budget vs actual bars: main types hold their categories, and a
// category opens to list every transaction behind its actual amount.
export default function BudgetActualBreakdown({ groups, onOpenTx }) {
  const [closedGroups, setClosedGroups] = useState({});
  const [openCats, setOpenCats] = useState({});

  // Each category is scaled to its own budget: the budget bar fills the row and
  // the actual bar shows how much of it has been spent.
  const usedPct = (cat) => (cat.budget > 0 ? (cat.actual / cat.budget) * 100 : cat.actual > 0 ? 100 : 0);

  // Actual spending is green until it passes the budget (then red); landing exactly
  // on the budget shows it in blue, alongside the budget figure.
  const budgetState = (actual, budget) => {
    const a = Math.round((actual || 0) * 100);
    const b = Math.round((budget || 0) * 100);
    if (b > 0 && a > b) return 'over';
    if (b > 0 && a === b) return 'equal';
    return 'under';
  };
  const actualText = (state) =>
    state === 'over' ? 'text-rose-600' : state === 'equal' ? 'text-blue-600' : 'text-emerald-600';
  const actualBar = (state) =>
    state === 'over'
      ? 'from-rose-400 to-rose-600'
      : state === 'equal'
        ? 'from-blue-400 to-blue-600'
        : 'from-emerald-400 to-emerald-600';

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-4 px-1 pb-0.5 text-[12px] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />Actual
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-blue-500" />Budget
        </span>
      </div>

      {groups.map((group) => {
        const groupClosed = !!closedGroups[group.key];
        const groupState = budgetState(group.actual, group.budget);
        return (
          <div key={group.key} className="rounded-lg border border-border overflow-hidden">
            <button
              type="button"
              onClick={() => setClosedGroups((s) => ({ ...s, [group.key]: !s[group.key] }))}
              aria-expanded={!groupClosed}
              className="w-full flex items-center gap-1.5 px-2 py-2 bg-slate-50 text-left select-none"
            >
              <ChevronDown
                className={cn('w-3.5 h-3.5 shrink-0 text-slate-500 transition-transform', groupClosed && '-rotate-90')}
              />
              <span className="text-[13px] font-semibold uppercase tracking-wide text-slate-700 truncate flex-1">
                {group.label}
              </span>
              <span className={cn('text-[12px] font-semibold tabular-nums whitespace-nowrap', actualText(groupState))}>{eur(group.actual)}</span>
              <span className="text-[11px] text-blue-700 tabular-nums whitespace-nowrap">{eur(group.budget)}</span>
            </button>

            {!groupClosed && (
              <div className="divide-y divide-slate-100">
                {group.categories.map((cat) => {
                  const catOpen = !!openCats[cat.key + group.key];
                  const hasTxs = cat.txs.length > 0;
                  // One decimal keeps an over-budget figure honest (118.4%, not a rounded 118% or a capped 100%).
                  const usedRaw = usedPct(cat);
                  const used = Math.round(usedRaw * 10) / 10;
                  const catState = budgetState(cat.actual, cat.budget);
                  // Colour follows the figure shown: over budget is red, exactly on budget is blue.
                  const pctClass = actualText(catState);
                  return (
                    <div key={cat.key}>
                      <button
                        type="button"
                        onClick={() => setOpenCats((s) => ({ ...s, [cat.key + group.key]: !s[cat.key + group.key] }))}
                        aria-expanded={catOpen}
                        className="w-full px-2 py-2 text-left select-none active:bg-slate-50"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-[13px] text-slate-800 truncate flex-1">{cat.label}</span>
                          <span className={cn('text-[12px] font-semibold tabular-nums whitespace-nowrap', actualText(catState))}>{eur(cat.actual)}</span>
                          <span className="text-[11px] text-blue-700 tabular-nums whitespace-nowrap">{eur(cat.budget)}</span>
                          <ChevronDown
                            className={cn('w-3.5 h-3.5 shrink-0 text-slate-400 transition-transform', !catOpen && '-rotate-90')}
                          />
                        </div>
                        <div className="mt-1.5 space-y-1">
                          <div className="h-1.5 w-full rounded-full bg-blue-500" />
                          <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className={cn('h-full rounded-full bg-gradient-to-r', actualBar(catState))}
                              style={{ width: `${Math.min(100, usedRaw)}%` }}
                            />
                          </div>
                          <div className="text-right">
                            <span
                              className={cn(
                                'text-[11px] font-semibold tabular-nums',
                                pctClass
                              )}
                            >
                              {Number.isInteger(used) ? used : used.toFixed(1)}%
                            </span>
                          </div>
                        </div>
                      </button>

                      {catOpen && (
                        <div className="bg-slate-50/70 border-t border-slate-100">
                          {hasTxs ? (
                            cat.txs.map((t) => (
                              <button
                                key={t.id}
                                type="button"
                                onClick={() => onOpenTx(t.id)}
                                className="w-full flex items-center gap-2 pl-4 pr-2 py-1.5 text-left active:opacity-70"
                              >
                                <span className="text-[11px] text-muted-foreground w-12 shrink-0">{shortDate(t.date)}</span>
                                <span className="text-[12px] text-slate-700 truncate flex-1">
                                  {t.description || t.subcategory || t.category || 'Transaction'}
                                </span>
                                <span className={cn('text-[12px] font-medium tabular-nums whitespace-nowrap', actualText(catState))}>
                                  {eur(t.amount)}
                                </span>
                              </button>
                            ))
                          ) : (
                            <p className="pl-4 pr-2 py-2 text-[12px] text-muted-foreground">
                              No transactions in this category.
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}