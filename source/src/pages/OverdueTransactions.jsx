import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { getOverdueItems } from '@/lib/overdue';
import { budgetsQuery, categoriesQuery, txsQuery } from '@/lib/periodQueries';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowLeft, AlertTriangle, ChevronDown } from 'lucide-react';

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

function eur(n) {
  return '€' + (n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function DetailRow({ label, value }) {
  return (
    <div className="flex items-start justify-between gap-3 text-xs">
      <span className="text-muted-foreground shrink-0">{label}</span>
      <span className="font-medium text-right break-words">{value}</span>
    </div>
  );
}

export default function OverdueTransactions() {
  const navigate = useNavigate();
  const [expandedId, setExpandedId] = useState(null);
  const [showSummary, setShowSummary] = useState(true);
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();

  // Same query keys as the Dashboard, so data already loaded there is reused (no second download).
  const { data: allCats = [], isLoading: loadingCats } = useQuery(categoriesQuery);
  const dueCats = useMemo(
    () => allCats.filter((c) => (c.main_type || '').toUpperCase() === 'EXPENSES' && c.due_day != null),
    [allCats]
  );
  const { data: budgets = [], isLoading: loadingBud } = useQuery(budgetsQuery(month, year));
  const { data: txs = [], isLoading: loadingTx } = useQuery(txsQuery(month, year));

  const items = useMemo(
    () => getOverdueItems(dueCats, budgets, txs, month, year),
    [dueCats, budgets, txs, month, year]
  );
  const total = items.reduce((s, i) => s + (i.amount || 0), 0);
  const loading = loadingCats || loadingBud || loadingTx;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" onClick={() => navigate('/dashboard')} aria-label="Back to dashboard">
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div className="min-w-0">
          <h2 className="text-xl font-heading font-semibold">Overdue Transactions</h2>
          <p className="text-sm text-muted-foreground">{MONTHS[month - 1]} {year}</p>
        </div>
      </div>

      <Card>
        <button
          type="button"
          onClick={() => setShowSummary((v) => !v)}
          aria-expanded={showSummary}
          className="w-full p-3 flex items-center gap-2 text-left select-none active:opacity-60"
        >
          <div className="w-8 h-8 shrink-0 rounded-md flex items-center justify-center bg-rose-100 text-rose-700">
            <AlertTriangle className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted-foreground">Overdue items</p>
            <p className="text-sm font-heading font-semibold text-rose-700">
              {items.length} {items.length === 1 ? 'item' : 'items'} · {eur(total)}
            </p>
          </div>
          <ChevronDown className={`w-4 h-4 shrink-0 text-muted-foreground transition-transform ${showSummary ? 'rotate-180' : ''}`} />
        </button>
        {showSummary && (
          <CardContent className="p-3 pt-0">
            {loading ? (
              <p className="text-sm text-muted-foreground">Loading…</p>
            ) : items.length === 0 ? (
              <p className="text-sm text-muted-foreground">No overdue transactions.</p>
            ) : (
              <div className="divide-y divide-border">
                {items.map((u) => {
                  const expanded = expandedId === u.id;
                  const dueLabel = u.due.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
                  return (
                    <div key={u.id} className="py-1">
                      <button
                        type="button"
                        onClick={() => setExpandedId(expanded ? null : u.id)}
                        aria-expanded={expanded}
                        className="w-full flex items-center gap-3 py-2 text-left select-none active:opacity-60"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-medium truncate text-rose-600">{u.label}</div>
                          <div className="text-xs text-muted-foreground truncate">
                            {u.category} · Due {dueLabel}
                          </div>
                        </div>
                        <div className="text-right whitespace-nowrap">
                          <div className="text-sm font-medium">{eur(u.amount)}</div>
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-rose-100 text-rose-700">
                            {u.daysOverdue} {u.daysOverdue === 1 ? 'day' : 'days'} overdue
                          </span>
                        </div>
                        <ChevronDown className={`w-4 h-4 shrink-0 text-muted-foreground transition-transform ${expanded ? 'rotate-180' : ''}`} />
                      </button>
                      {expanded && (
                        <div className="mb-2 rounded-md bg-muted/50 p-2.5 space-y-1.5">
                          <DetailRow label="Due date" value={dueLabel} />
                          <DetailRow label="Amount" value={eur(u.amount)} />
                          <DetailRow label="Days overdue" value={`${u.daysOverdue} ${u.daysOverdue === 1 ? 'day' : 'days'}`} />
                          <DetailRow label="Category" value={u.category || '—'} />
                          {u.subcategory && <DetailRow label="Subcategory" value={u.subcategory} />}
                          {u.description && <DetailRow label="Description" value={u.description} />}
                          {u.txId && (
                            <Button
                              variant="outline"
                              size="sm"
                              className="w-full h-8 mt-1"
                              onClick={() => navigate(`/transactions?tx=${u.txId}`)}
                            >
                              View transaction
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        )}
      </Card>
    </div>
  );
}