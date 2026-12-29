import React, { useState, useMemo, useEffect, lazy, Suspense } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { usePeriod } from '@/lib/periodContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import { Plus, Pencil, Trash2, ArrowDownToLine, ArrowUpToLine } from 'lucide-react';
import { exportTransactionsCsv } from '@/lib/transactionsCsv';
import ImportTransactionsDialog from '@/components/import/ImportTransactionsDialog';
import { isSideIncomeSub, isSurplusIncomeSub, normalizeIncomeSubLabel } from '@/lib/incomeCategories';
import { futureRowClass } from '@/lib/transactionDates';
import { invalidateTransactionQueries } from '@/lib/refreshTransactions';
import { txsQuery } from '@/lib/periodQueries';

// The add/edit form (dialogs, pickers, selects) is only needed once a row is opened,
// so it loads on demand and stays out of the first screen's download.
const TransactionForm = lazy(() => import('@/components/TransactionForm'));

function eur(n) {
  return '€' + (n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function masterCategory(t) {
  const mt = (t.main_type || '').toUpperCase();
  if (mt === 'INCOME') return 'Income';
  if (mt === 'INVESTMENTS') return 'Investments';
  if (mt.includes('SAVINGS')) return 'Savings';
  if (mt.includes('DEBT') || (t.category || '').toUpperCase().includes('DEBT')) return 'Debts';
  return 'Expenses';
}

export default function Transactions() {
  const { month, year } = usePeriod();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [prefill, setPrefill] = useState(null);
  // True when the dialog was opened from a Dashboard upcoming row: no Delete there.
  const [fromUpcoming, setFromUpcoming] = useState(false);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  // Render a page of rows first so opening the tab is instant on large periods.
  const [visibleCount, setVisibleCount] = useState(50);

  const { data: txs = [], isLoading } = useQuery({
    ...txsQuery(month, year),
    placeholderData: (prev) => prev,
  });

  const filtered = useMemo(() => {
    return txs
      .filter((t) => {
        if (filter === 'all') return true;
        const mt = (t.main_type || '').toUpperCase();
        if (filter === 'MAIN_INCOME') return mt === 'INCOME' && !isSideIncomeSub(t.subcategory) && !isSurplusIncomeSub(t.subcategory);
        if (filter === 'SIDE_INCOME') return mt === 'INCOME' && isSideIncomeSub(t.subcategory);
        if (filter === 'SURPLUS') return mt === 'INCOME' && isSurplusIncomeSub(t.subcategory);
        return mt === filter;
      })
      .filter((t) => {
        if (!search) return true;
        const q = search.toLowerCase();
        return (t.description || '').toLowerCase().includes(q) ||
          (t.category || '').toLowerCase().includes(q) ||
          (t.subcategory || '').toLowerCase().includes(q) ||
          (t.credit_card_type || '').toLowerCase().includes(q) ||
          (t.wolt_order ? 'wolt' : '').includes(q);
      })
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [txs, filter, search]);

  const visible = useMemo(() => filtered.slice(0, visibleCount), [filtered, visibleCount]);

  useEffect(() => {
    setVisibleCount(50);
  }, [month, year, filter, search]);

  // Opened from the Dashboard's upcoming list: open that transaction straight away,
  // or start a new one pre-filled with the upcoming row's details.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get('tx');
    const isNew = params.get('new');
    if (!id && !isNew) return;
    window.history.replaceState({}, '', window.location.pathname);
    setFromUpcoming(params.get('from') === 'upcoming');
    if (id) {
      base44.entities.Transaction.get(id)
        .then((t) => {
          if (!t) return;
          setEditing(t);
          setOpen(true);
        })
        .catch(() => {});
      return;
    }
    const values = {
      main_type: params.get('main_type') || 'EXPENSES',
      category: params.get('category') || '',
      subcategory: params.get('subcategory') || '',
      amount: params.get('amount') || '',
    };
    if (params.get('date')) values.date = params.get('date');
    setPrefill(values);
    setEditing(null);
    setOpen(true);
  }, []);

  function handleSaved() {
    setOpen(false);
    setEditing(null);
    setPrefill(null);
    setFromUpcoming(false);
    invalidateTransactionQueries(qc);
  }

  async function handleDelete(id) {
    if (!confirm('Delete this transaction?')) return;
    await base44.entities.Transaction.delete(id);
    invalidateTransactionQueries(qc);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-2xl font-heading font-semibold">Transactions</h2>
          <p className="text-sm text-muted-foreground">{filtered.length} records {month === 0 ? 'this year' : 'this month'}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={() => setImportOpen(true)} aria-label="Import transactions">
            <ArrowDownToLine className="w-4 h-4 sm:mr-1" /><span className="hidden sm:inline">Import</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => exportTransactionsCsv(filtered, month === 0 ? String(year) : `${year}-${String(month).padStart(2, '0')}`)}
            disabled={filtered.length === 0}
            aria-label="Export transactions"
          >
            <ArrowUpToLine className="w-4 h-4 sm:mr-1" /><span className="hidden sm:inline">Export</span>
          </Button>
          <Button className="bg-blue-900 hover:bg-blue-800 text-white h-[47px] px-5 text-base" onClick={() => { setEditing(null); setOpen(true); }} aria-label="Add transaction">
            <Plus className="w-5 h-5 sm:mr-1" /><span className="hidden sm:inline">Add Transaction</span>
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <Select value={filter} onValueChange={setFilter}>
          <SelectTrigger className="w-[160px]"><SelectValue placeholder="All types" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
            <SelectItem value="MAIN_INCOME">Main Income</SelectItem>
            <SelectItem value="SIDE_INCOME">Non-Taxable Funds</SelectItem>
            <SelectItem value="SURPLUS">Surplus</SelectItem>
            <SelectItem value="SAVINGS">Savings</SelectItem>
            <SelectItem value="INVESTMENTS">Investments</SelectItem>
            <SelectItem value="EXPENSES">Expenses</SelectItem>
          </SelectContent>
        </Select>
        <Input
          placeholder="Search description, category…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-xs"
        />
        <Button
          className="bg-black text-white hover:bg-black/90"
          onClick={() => { setFilter('all'); setSearch(''); }}
        >
          Clear Filter
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-sm text-muted-foreground">Loading…</div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">No transactions found.</div>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 text-muted-foreground">
                    <tr>
                      <th className="text-left font-medium px-4 py-3">Date</th>
                      <th className="text-left font-medium px-4 py-3">Master Category</th>
                      <th className="text-left font-medium px-4 py-3">Category</th>
                      <th className="text-left font-medium px-4 py-3">Subcategory</th>
                      <th className="text-left font-medium px-4 py-3">Description</th>
                      <th className="text-right font-medium px-4 py-3">Amount</th>
                      <th className="px-4 py-3"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {visible.map((t) => {
                      const isIncome = (t.main_type || '').toUpperCase() === 'INCOME';
                      return (
                        <tr key={t.id} className={`hover:bg-muted/30 select-none ${futureRowClass(t, isIncome ? 'bg-emerald-50' : '')}`}>
                          <td className="px-4 py-3 whitespace-nowrap">{new Date(t.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
                          <td className="px-4 py-3">{masterCategory(t)}</td>
                          <td className="px-4 py-3">{t.category}</td>
                          <td className="px-4 py-3 text-muted-foreground">{normalizeIncomeSubLabel(t.subcategory)}</td>
                          <td className="px-4 py-3">{t.description || '—'}</td>
                          <td className={`px-4 py-3 text-right font-medium ${isIncome ? 'text-emerald-600' : ''}`}>
                            {isIncome ? '+' : '−'}{eur(t.amount)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button className="inline-flex items-center justify-center w-9 h-9 rounded-md text-muted-foreground hover:bg-muted hover:text-foreground select-none" onClick={() => { setEditing(t); setOpen(true); }} aria-label="Edit">
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button className="inline-flex items-center justify-center w-9 h-9 rounded-md text-rose-500 hover:bg-rose-50 hover:text-rose-600 select-none" onClick={() => handleDelete(t.id)} aria-label="Delete">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <div className="md:hidden divide-y divide-border">
                {visible.map((t) => {
                  const isIncome = (t.main_type || '').toUpperCase() === 'INCOME';
                  return (
                    <div key={t.id} className={`p-4 select-none ${futureRowClass(t, isIncome ? 'bg-emerald-50' : '')}`}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-medium truncate">{t.description || '—'}</div>
                          <div className="text-xs text-muted-foreground mt-0.5">
                            {new Date(t.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })} · {masterCategory(t)} · {t.category}
                            {t.subcategory ? ` · ${normalizeIncomeSubLabel(t.subcategory)}` : ''}
                          </div>
                        </div>
                        <div className={`font-medium whitespace-nowrap ${isIncome ? 'text-emerald-600' : ''}`}>
                          {isIncome ? '+' : '−'}{eur(t.amount)}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 mt-3">
                        <button className="inline-flex items-center justify-center min-w-[44px] h-9 px-3 rounded-md text-sm text-muted-foreground border border-border hover:bg-muted select-none" onClick={() => { setEditing(t); setOpen(true); }}>
                          <Pencil className="w-4 h-4 mr-1.5" /> Edit
                        </button>
                        <button className="inline-flex items-center justify-center min-w-[44px] h-9 px-3 rounded-md text-sm text-rose-500 border border-border hover:bg-rose-50 select-none" onClick={() => handleDelete(t.id)}>
                          <Trash2 className="w-4 h-4 mr-1.5" /> Delete
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {filtered.length > visibleCount && (
                <div className="p-4 text-center border-t border-border">
                  <Button variant="outline" onClick={() => setVisibleCount((c) => c + 50)}>
                    Show {Math.min(50, filtered.length - visibleCount)} more of {filtered.length}
                  </Button>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <ImportTransactionsDialog open={importOpen} onOpenChange={setImportOpen} />

      <Suspense fallback={null}>
        <TransactionForm
          open={open}
          onOpenChange={(v) => { setOpen(v); if (!v) { setPrefill(null); setFromUpcoming(false); } }}
          transaction={editing}
          initialValues={prefill}
          hideDelete={fromUpcoming}
          onSaved={handleSaved}
          defaultMonth={month}
          defaultYear={year}
        />
      </Suspense>
    </div>
  );
}