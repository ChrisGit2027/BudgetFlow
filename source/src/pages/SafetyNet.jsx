import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { usePeriod } from '@/lib/periodContext';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Shield } from 'lucide-react';
import { isSurplusIncomeSub } from '@/lib/incomeCategories';
import { budgetsQuery, txsQuery } from '@/lib/periodQueries';

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

function eur(n) {
  return '€' + (n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function Row({ label, value, strong }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className={strong ? 'font-semibold' : 'font-medium'}>{value}</span>
    </div>
  );
}

export default function SafetyNet() {
  const navigate = useNavigate();
  const { year } = usePeriod();
  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  const { data: capitals = [], isLoading: loadingCapital } = useQuery({
    queryKey: ['capital-year', year],
    queryFn: () => base44.entities.Capital.filter({ year }),
  });
  const { data: budgets = [], isLoading: loadingBudgets } = useQuery(budgetsQuery(0, year));
  const { data: txs = [], isLoading: loadingTxs } = useQuery(txsQuery(0, year));

  const months = useMemo(() => {
    return MONTHS.map((name, i) => {
      const month = i + 1;
      const capital = capitals.filter((c) => c.month === month).reduce((s, c) => s + (c.amount || 0), 0);
      const monthBudgets = budgets.filter((b) => b.month === month);
      const monthTxs = txs.filter((t) => t.month === month);

      let income = 0, expenses = 0, savings = 0, investments = 0;
      for (const t of monthTxs) {
        // Upcoming transactions are plans, not money already spent (same rule as the Dashboard).
        if (t.status === 'upcoming') continue;
        const mt = (t.main_type || '').toUpperCase();
        if (mt === 'INCOME') {
          if (!isSurplusIncomeSub(t.subcategory)) income += t.amount || 0;
        } else if (mt === 'INVESTMENTS') {
          investments += t.amount || 0;
        } else if (mt.includes('SAVINGS')) {
          savings += t.amount || 0;
        } else {
          expenses += t.amount || 0;
        }
      }

      const budgetTotal = monthBudgets
        .filter((b) => {
          const mt = (b.main_type || '').toUpperCase();
          return mt !== 'INCOME' && mt !== 'SAVINGS' && mt !== 'INVESTMENTS' && !mt.includes('SAVINGS');
        })
        .reduce((s, b) => s + (b.amount || 0), 0);

      const available = capital + income - expenses - savings - investments;
      const budgetRemaining = budgetTotal - expenses;
      const safety = budgetRemaining < 0 ? 0 : available - budgetRemaining;

      return {
        month,
        name,
        capital,
        income,
        expenses,
        savings,
        investments,
        available,
        budgetTotal,
        budgetRemaining,
        safety,
        hasData: capital !== 0 || monthTxs.length > 0 || monthBudgets.length > 0,
      };
    }).filter((m) => m.hasData);
  }, [capitals, budgets, txs]);

  const loading = loadingCapital || loadingBudgets || loadingTxs;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" onClick={() => navigate('/dashboard')} aria-label="Back to dashboard">
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div className="min-w-0">
          <h2 className="text-xl font-heading font-semibold">Safety Net</h2>
          <p className="text-sm text-muted-foreground">Monthly safety net for {year}</p>
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : months.length === 0 ? (
        <p className="text-sm text-muted-foreground">No data for {year}.</p>
      ) : (
        <div className="space-y-3">
          {months.map((m) => {
            const isCurrent = m.month === currentMonth && year === currentYear;
            return (
              <Card key={m.month} className={isCurrent ? 'border-blue-300' : ''}>
                <CardContent className="p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-7 h-7 shrink-0 rounded-md flex items-center justify-center bg-blue-100 text-blue-700">
                        <Shield className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{m.name}</p>
                        {isCurrent && (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-blue-100 text-blue-700">
                            This month
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] text-muted-foreground">Safety Net</p>
                      <p className={`text-sm font-heading font-semibold ${m.safety >= 0 ? 'text-blue-700' : 'text-rose-600'}`}>
                        {eur(m.safety)}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1 text-xs pt-2 border-t border-border">
                    <Row label="Start of Month Capital" value={eur(m.capital)} />
                    <Row label="Income" value={eur(m.income)} />
                    <Row label="Expenses" value={eur(m.expenses)} />
                    <Row label="Savings" value={eur(m.savings)} />
                    <Row label="Investments" value={eur(m.investments)} />
                    <Row label="Available Money" value={eur(m.available)} strong />
                    <Row label="Budget Remaining" value={eur(m.budgetRemaining)} strong />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}