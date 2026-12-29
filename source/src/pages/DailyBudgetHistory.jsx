import React, { useEffect, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent } from '@/components/ui/card';
import { ArrowLeft, CalendarDays } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import DailyBudgetGroup from '@/components/DailyBudgetGroup';
import { buildFixedMap } from '@/lib/fixed';
import buildHistoryDays from '@/lib/dailyBudgetHistory';

// Local calendar day, built from the parts so no timezone shift can move it.
const localDateKey = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export default function DailyBudgetHistory() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const todayKey = localDateKey(new Date());

  const { data: snapshots = [], isLoading } = useQuery({
    queryKey: ['daily-budget-history'],
    queryFn: async () => {
      const page = await base44.entities.DailyBudget.list({ sort: '-date', limit: 100 });
      return page.items;
    },
    // The history is a live log: never serve it from cache, refetch whenever the
    // page opens, regains focus or the connection comes back.
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['categories-all'],
    queryFn: () => base44.entities.Category.filter({}),
    staleTime: 0,
    refetchOnMount: 'always',
  });
  const fixedMap = useMemo(() => buildFixedMap(categories), [categories]);

  // The history covers this month, plus any earlier month that has a saved day.
  const startDate = useMemo(() => {
    const monthStart = `${todayKey.slice(0, 7)}-01`;
    const oldest = snapshots.reduce((min, s) => (s.date && (!min || s.date < min) ? s.date : min), '');
    return oldest && oldest < monthStart ? `${oldest.slice(0, 7)}-01` : monthStart;
  }, [snapshots, todayKey]);

  const years = useMemo(() => {
    const set = new Set([Number(startDate.slice(0, 4)), Number(todayKey.slice(0, 4))]);
    for (const s of snapshots) {
      const y = Number(String(s.date || '').slice(0, 4));
      if (y) set.add(y);
    }
    return [...set].filter(Boolean);
  }, [snapshots, startDate, todayKey]);

  // Transactions are loaded by the dates they were made on, so each day shown is a
  // real spending day and its figures are always the current ones.
  const { data: txs = [], isPending: loadingTxs } = useQuery({
    queryKey: ['daily-budget-history-txs', startDate, todayKey],
    queryFn: async () => {
      const page = await base44.entities.Transaction.filter(
        { date: { $gte: startDate, $lte: todayKey } },
        { sort: '-date', limit: 1000 }
      );
      return page.items;
    },
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });

  // Budgets and capital for those months, so a day without a saved allowance can still
  // show the allowance the app would have calculated for it.
  const { data: budgets = [], isPending: loadingBudgets } = useQuery({
    queryKey: ['daily-budget-history-budgets', years],
    queryFn: () => base44.entities.Budget.filter({ year: { $in: years } }),
    enabled: years.length > 0,
  });
  const { data: capitals = [], isPending: loadingCapitals } = useQuery({
    queryKey: ['daily-budget-history-capitals', years],
    queryFn: () => base44.entities.Capital.filter({ year: { $in: years } }),
    enabled: years.length > 0,
  });

  const days = useMemo(
    () => buildHistoryDays({ snapshots, txs, budgets, capitals, fixedMap }),
    [snapshots, txs, budgets, capitals, fixedMap]
  );

  // Any change saved to a daily budget or a transaction refreshes the page straight away.
  useEffect(() => {
    const unsubscribe = base44.entities.DailyBudget.subscribe(() => {
      qc.invalidateQueries({ queryKey: ['daily-budget-history'] });
    });
    const unsubscribeTxs = base44.entities.Transaction.subscribe(() => {
      qc.invalidateQueries({ queryKey: ['daily-budget-history-txs'] });
    });
    return () => {
      unsubscribe();
      unsubscribeTxs();
    };
  }, [qc]);

  const loading = isLoading || loadingTxs || loadingBudgets || loadingCapitals;

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2">
        <button
          type="button"
          onClick={() => navigate('/dashboard')}
          aria-label="Back to dashboard"
          className="shrink-0 w-9 h-9 -ml-1 rounded-full flex items-center justify-center text-foreground active:opacity-60"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <h2 className="text-2xl font-heading font-semibold">Daily Budget History</h2>
          <p className="text-sm text-muted-foreground">Each day's allowance, what was spent and what was left.</p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="w-6 h-6 border-[3px] border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
        </div>
      ) : days.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
            <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
              <CalendarDays className="w-5 h-5" />
            </div>
            <p className="text-sm text-muted-foreground">No daily budgets saved yet.</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="divide-y divide-border">
              {days.map((day) => (
                <DailyBudgetGroup
                  key={day.date}
                  date={day.date}
                  budget={day.budget}
                  spent={day.spent}
                  balance={day.balance}
                  txs={day.txs}
                />
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}