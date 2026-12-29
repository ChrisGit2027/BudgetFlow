import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { FileDown, Eye, EyeOff } from 'lucide-react';
import { usePeriod } from '@/lib/periodContext';
import { budgetsQuery, txsQuery } from '@/lib/periodQueries';
import { buildMonthlyRows, buildWeeklyRows } from '@/lib/reportData';
import { normalizeIncomeSubLabel } from '@/lib/incomeCategories';
import SummaryTable from '@/components/reports/SummaryTable';
import ExportReportDialog from '@/components/reports/ExportReportDialog';
import BudgetActualBreakdown from '@/components/BudgetActualBreakdown';
import SpendingPieChart from '@/components/SpendingPieChart';
import CustomReportsCard from '@/components/reports/CustomReportsCard';

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

function HideBtn({ hidden, onToggle }) {
  return (
    <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); onToggle(); }} className="h-7 px-2 text-xs">
      {hidden ? <><EyeOff className="w-3.5 h-3.5 mr-1" />Show</> : <><Eye className="w-3.5 h-3.5 mr-1" />Hide</>}
    </Button>
  );
}

export default function Reports() {
  const { month, year } = usePeriod();
  const navigate = useNavigate();
  const [hidden, setHidden] = useState({ monthly: true, weekly: true, chart: true, spending: true });
  const [exportOpen, setExportOpen] = useState(false);
  const toggle = (k) => setHidden((h) => ({ ...h, [k]: !h[k] }));

  const { data: yearTxs = [], isLoading } = useQuery({
    ...txsQuery(0, year),
    placeholderData: (prev) => prev,
  });
  // The charts follow the period selected in the header, like they did on the Dashboard.
  const { data: periodTxs = [], isLoading: loadingPeriodTxs } = useQuery({
    ...txsQuery(month, year),
    placeholderData: (prev) => prev,
  });
  const { data: budgets = [], isLoading: loadingBudgets } = useQuery({
    ...budgetsQuery(month, year),
    placeholderData: (prev) => prev,
  });

  const { rows: monthlyRows, total: monthlyTotal } = useMemo(() => buildMonthlyRows(yearTxs, year), [yearTxs, year]);
  const { rows: weeklyRows, total: weeklyTotal } = useMemo(() => buildWeeklyRows(yearTxs, month, year), [yearTxs, month, year]);

  const weeklyLabel = month === 0 ? `All Months ${year}` : `${MONTHS[month - 1]} ${year}`;

  // Upcoming (unpaid) transactions are plans, not real money movements, so they stay out of the charts.
  const actualTxs = useMemo(() => periodTxs.filter((t) => t.status !== 'upcoming'), [periodTxs]);

  // Budget vs actual, grouped by main type, each category keeping its transactions.
  const chartGroups = useMemo(() => {
    const norm = (s) => (s || '').trim().toUpperCase();
    const prettyMain = (mt) => {
      const s = (mt || 'Other').replace(/_/g, ' ').trim();
      return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
    };
    const groups = new Map();
    const getGroup = (mt) => {
      const key = norm(mt) || 'OTHER';
      if (!groups.has(key)) groups.set(key, { key, label: prettyMain(mt), categories: new Map() });
      return groups.get(key);
    };
    const getCat = (group, label) => {
      const key = norm(label) || 'UNCATEGORISED';
      if (!group.categories.has(key)) {
        group.categories.set(key, {
          key,
          label: normalizeIncomeSubLabel(label) || 'Uncategorised',
          budget: 0,
          actual: 0,
          txs: [],
        });
      }
      return group.categories.get(key);
    };
    for (const b of budgets) {
      const label = b.subcategory || b.category;
      const cat = getCat(getGroup(b.main_type), label);
      cat.budget += b.amount || 0;
      cat.label = normalizeIncomeSubLabel(label) || cat.label;
    }
    for (const t of actualTxs) {
      const cat = getCat(getGroup(t.main_type), t.subcategory || t.category);
      cat.actual += t.amount || 0;
      cat.txs.push({
        id: t.id,
        date: t.date,
        description: t.description,
        subcategory: t.subcategory,
        category: t.category,
        amount: t.amount || 0,
      });
    }
    return [...groups.values()]
      .map((g) => {
        const categories = [...g.categories.values()]
          // A category with no budget has no bar to compare, so it stays out of this report.
          .filter((c) => c.budget > 0)
          .map((c) => ({ ...c, txs: [...c.txs].sort((a, b) => new Date(b.date) - new Date(a.date)) }))
          .sort((a, b) => (b.actual + b.budget) - (a.actual + a.budget));
        return {
          ...g,
          categories,
          budget: categories.reduce((s, c) => s + c.budget, 0),
          actual: categories.reduce((s, c) => s + c.actual, 0),
        };
      })
      .filter((g) => g.categories.length > 0)
      .sort((a, b) => (b.actual + b.budget) - (a.actual + a.budget));
  }, [actualTxs, budgets]);

  // Total spending by category for the selected period, biggest first. Each slice
  // keeps its transactions so tapping it can list them.
  const spendingData = useMemo(() => {
    const byCat = new Map();
    for (const t of actualTxs) {
      const mt = (t.main_type || '').toUpperCase();
      if (mt === 'INCOME' || mt === 'INVESTMENTS' || mt.includes('SAVINGS')) continue;
      const label = normalizeIncomeSubLabel(t.subcategory) || t.category || 'Uncategorised';
      if (!byCat.has(label)) byCat.set(label, { name: label, value: 0, txs: [] });
      const row = byCat.get(label);
      row.value += t.amount || 0;
      row.txs.push({
        id: t.id,
        date: t.date,
        description: t.description,
        category: t.category,
        subcategory: t.subcategory,
        amount: t.amount || 0,
      });
    }
    const rows = [...byCat.values()]
      .filter((d) => d.value > 0)
      .sort((a, b) => b.value - a.value)
      .map((d) => ({ ...d, txs: [...d.txs].sort((a, b) => new Date(b.date) - new Date(a.date)) }));
    if (rows.length <= 8) return rows;
    const rest = rows.slice(8);
    return [
      ...rows.slice(0, 8),
      {
        name: 'Other',
        value: rest.reduce((s, d) => s + d.value, 0),
        txs: rest.flatMap((d) => d.txs).sort((a, b) => new Date(b.date) - new Date(a.date)),
      },
    ];
  }, [actualTxs]);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-2xl font-heading font-semibold">Reports</h2>
          <p className="text-sm text-muted-foreground">Monthly and weekly totals for {year}.</p>
        </div>
        <Button size="sm" className="shrink-0" onClick={() => setExportOpen(true)}>
          <FileDown className="w-4 h-4 mr-1" />Export PDF
        </Button>
      </div>

      <ExportReportDialog
        open={exportOpen}
        onOpenChange={setExportOpen}
        year={year}
        periodLabel={weeklyLabel}
        monthlyRows={monthlyRows}
        monthlyTotal={monthlyTotal}
        weeklyRows={weeklyRows}
        weeklyTotal={weeklyTotal}
        loading={isLoading}
      />

      <Card>
        <CardHeader className="p-4 pb-2 cursor-pointer select-none" onClick={() => toggle('weekly')}>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Weekly Summary</CardTitle>
            <HideBtn hidden={hidden.weekly} onToggle={() => toggle('weekly')} />
          </div>
        </CardHeader>
        {!hidden.weekly && (
          <CardContent className="p-3 pt-0">
            {isLoading ? (
              <p className="text-sm text-muted-foreground">Loading…</p>
            ) : (
              <>
                <p className="text-[11px] text-muted-foreground mb-1">{weeklyLabel}</p>
                <SummaryTable firstHeader="Week" rows={weeklyRows} total={weeklyTotal} emptyText="No transactions in this period." />
              </>
            )}
          </CardContent>
        )}
      </Card>

      <Card>
        <CardHeader className="p-4 pb-2 cursor-pointer select-none" onClick={() => toggle('monthly')}>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Monthly Summary</CardTitle>
            <HideBtn hidden={hidden.monthly} onToggle={() => toggle('monthly')} />
          </div>
        </CardHeader>
        {!hidden.monthly && (
          <CardContent className="p-3 pt-0">
            {isLoading ? (
              <p className="text-sm text-muted-foreground">Loading…</p>
            ) : (
              <SummaryTable firstHeader="Month" rows={monthlyRows} total={monthlyTotal} emptyText="No transactions this year." />
            )}
          </CardContent>
        )}
      </Card>

      <Card>
        <CardHeader className="p-4 pb-2 cursor-pointer select-none" onClick={() => toggle('chart')}>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Budget vs Actual Spending</CardTitle>
            <HideBtn hidden={hidden.chart} onToggle={() => toggle('chart')} />
          </div>
        </CardHeader>
        {!hidden.chart && (
          <CardContent className="p-3 pt-0">
            <p className="text-[11px] text-muted-foreground mb-2">{weeklyLabel}</p>
            {loadingPeriodTxs || loadingBudgets ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Loading…</p>
            ) : chartGroups.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No data for this period.</p>
            ) : (
              <BudgetActualBreakdown groups={chartGroups} onOpenTx={(id) => navigate('/transactions?tx=' + id)} />
            )}
          </CardContent>
        )}
      </Card>

      <Card>
        <CardHeader className="p-4 pb-2 cursor-pointer select-none" onClick={() => toggle('spending')}>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Spending by Category</CardTitle>
            <HideBtn hidden={hidden.spending} onToggle={() => toggle('spending')} />
          </div>
        </CardHeader>
        {!hidden.spending && (
          <CardContent className="p-3 pt-0">
            <p className="text-[11px] text-muted-foreground mb-2">{weeklyLabel}</p>
            {loadingPeriodTxs ? (
              <div className="h-[260px] flex items-center justify-center text-sm text-muted-foreground">Loading…</div>
            ) : spendingData.length === 0 ? (
              <div className="h-[260px] flex items-center justify-center text-sm text-muted-foreground">No spending for this period.</div>
            ) : (
              <SpendingPieChart data={spendingData} />
            )}
          </CardContent>
        )}
      </Card>

      <CustomReportsCard />
    </div>
  );
}