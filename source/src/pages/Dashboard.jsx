import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { usePeriod } from '@/lib/periodContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { TrendingUp, TrendingDown, PiggyBank, Shield, Eye, EyeOff, Coins, Bell, ChevronRight } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { isSideIncomeSub, isSurplusIncomeSub } from '@/lib/incomeCategories';
import SummaryDetailsDialog from '@/components/SummaryDetailsDialog';
import AvailableMoneyCard from '@/components/AvailableMoneyCard';
import StartCapitalCard from '@/components/StartCapitalCard';
import DailyVariableBudgetCard from '@/components/DailyVariableBudgetCard';
import RemainingMoneyCard from '@/components/RemainingMoneyCard';
import { isSavingsDraw } from '@/lib/savings';
import { getOverdueItems } from '@/lib/overdue';
import { useNavigate } from 'react-router-dom';
import { buildFixedMap, isFixed } from '@/lib/fixed';
import { FIXED_LABEL, VARIABLE_LABEL } from '@/lib/labels';
import { budgetsQuery, txsQuery } from '@/lib/periodQueries';

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

function eur(n) {
  return '€' + (n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

// Groups the integer part in thousands while keeping whatever decimal part is typed.
function withThousands(value) {
  const raw = value == null ? '' : String(value);
  if (!raw) return '';
  const [intPart, decPart] = raw.split('.');
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return decPart !== undefined ? `${grouped}.${decPart}` : grouped;
}

function summaryRows(budget, expenses, variance, prefix = '') {
  const usedPct = budget > 0 ? (expenses / budget) * 100 : 0;
  const barWidth = Math.min(100, usedPct);
  const barColor = usedPct > 100 ? 'bg-rose-600' : 'bg-emerald-600';
  const budgetLabel = prefix ? `${prefix} Budget Expenses` : 'Expenses Budget';
  const actualLabel = prefix ? `${prefix} Actual Expenses` : 'Expenses';
  return (
    <div className="space-y-4">
      <div className="flex justify-between text-sm">
        <span className="text-slate-700">{budgetLabel}</span>
        <span className="font-medium text-slate-900">{eur(budget)}</span>
      </div>
      <div className="flex justify-between text-sm">
        <span className="text-slate-700">{actualLabel}</span>
        <span className="font-medium text-slate-900">{eur(expenses)}</span>
      </div>
      <div className="flex justify-between text-sm pt-2 border-t border-emerald-200">
        <span className="text-slate-700">{prefix ? `${prefix} Variance (Budget - Actual)` : 'Variance (Budget - Expenses)'}</span>
        <span className={`font-semibold ${variance >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{eur(variance)}</span>
      </div>
      <div className="pt-2">
        <div className="h-2 rounded-full bg-muted overflow-hidden">
          <div className={`h-full transition-all ${barColor}`} style={{ width: `${barWidth}%` }} />
        </div>
        <p className="text-xs text-slate-700 mt-2">
          <span className={usedPct > 100 ? 'text-rose-600 font-medium' : 'text-emerald-600 font-medium'}>
            {Math.round(usedPct)}%
          </span>{' '}
          of budget used
        </p>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon: Icon, accent, valueClass }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 p-2 pb-1">
        <CardTitle className="text-[9px] font-medium text-muted-foreground leading-tight">{title}</CardTitle>
        <div className={`w-5 h-5 shrink-0 rounded-md flex items-center justify-center ${accent}`}>
          <Icon className="w-3 h-3" />
        </div>
      </CardHeader>
      <CardContent className="p-2 pt-0">
        <div className={`text-sm font-heading font-semibold truncate ${valueClass || ''}`}>{eur(value)}</div>
      </CardContent>
    </Card>
  );
}

const isExpenses = (t) => {
  const mt = (t.main_type || '').toUpperCase();
  return mt !== 'INCOME' && mt !== 'INVESTMENTS' && !mt.includes('SAVINGS');
};

function buildUpcoming(dueCats, budgets, txs, mainType, month, year, allMonths, fixedCats = []) {
  const n = (s) => (s || '').trim().toLowerCase();
  const budMap = {};
  for (const b of budgets) {
    if ((b.main_type || '').toUpperCase() !== mainType) continue;
    const key = n(b.subcategory) || n(b.category);
    budMap[key] = (budMap[key] || 0) + (b.amount || 0);
  }
  const paidKeys = new Set();
  const plannedKeys = new Set();
  const actualMap = {};
  const txIdMap = {};
  for (const t of txs) {
    if ((t.main_type || '').toUpperCase() !== mainType) continue;
    const key = n(t.subcategory) || n(t.category);
    // A planned payment does not make the bill paid.
    if (t.status === 'upcoming') {
      plannedKeys.add(key);
      continue;
    }
    if (key) {
      paidKeys.add(key);
      actualMap[key] = (actualMap[key] || 0) + (t.amount || 0);
      if (!txIdMap[key] || new Date(t.date) > new Date(txIdMap[key].date)) txIdMap[key] = t;
    }
  }
  // Categories marked Fixed in Setup > Categories are always listed.
  const fixedKeys = new Set(fixedCats.map((c) => n(c.subcategory) || n(c.category)));
  const catMap = new Map();
  for (const c of [...(dueCats || []), ...fixedCats]) {
    const key = n(c.subcategory) || n(c.category);
    if (key && !catMap.has(key)) catMap.set(key, c);
  }
  const today = new Date(); today.setHours(0, 0, 0, 0);
  return [...catMap.entries()]
    // A bill that only has a planned payment is listed as that upcoming transaction instead.
    .filter(([key]) => paidKeys.has(key) || !plannedKeys.has(key))
    .map(([, c]) => {
      const key = n(c.subcategory) || n(c.category);
      const amount = budMap[key] || 0;
      let due = null;
      if (!allMonths && c.due_day) {
        due = new Date(year, month - 1, c.due_day);
        due.setHours(0, 0, 0, 0);
      }
      const isOverdue = due ? due < today : false;
      const isDueToday = due ? due.getTime() === today.getTime() : false;
      const isPaid = paidKeys.has(key);
      const status = isPaid ? 'paid' : (isDueToday ? 'due_today' : (isOverdue ? 'overdue' : 'unpaid'));
      return { c, txId: txIdMap[key] ? txIdMap[key].id : null, mainType, amount, actual: actualMap[key] || 0, due, label: c.subcategory || c.category, isOverdue, isPaid, status, isFixedCat: fixedKeys.has(key) };
    })
    .filter((x) => x.amount > 0 && (x.isFixedCat || x.due))
    .sort((a, b) => (b.due ? b.due.getTime() : -Infinity) - (a.due ? a.due.getTime() : -Infinity));
}

const SECTION_CONFIG = {
  mainIncome: { title: 'Main Income', description: 'Main income transactions across the year.', filterFn: (t) => (t.main_type || '').toUpperCase() === 'INCOME' && !isSurplusIncomeSub(t.subcategory) && !isSideIncomeSub(t.subcategory) },
  sideIncome: { title: 'Non-Taxable Funds', description: 'Non-taxable fund transactions across the year.', filterFn: (t) => (t.main_type || '').toUpperCase() === 'INCOME' && isSideIncomeSub(t.subcategory) },
  surplus: { title: 'Surplus', description: 'Surplus income transactions across the year.', filterFn: (t) => (t.main_type || '').toUpperCase() === 'INCOME' && isSurplusIncomeSub(t.subcategory) },
  expenses: { title: 'Expenses', description: 'Expense transactions across the year.', filterFn: isExpenses },
  savings: { title: 'Savings', description: 'All savings transactions across the year.', filterFn: (t) => (t.main_type || '').toUpperCase().includes('SAVINGS') },
  investments: { title: 'Investments', description: 'Investment transactions across the year.', filterFn: (t) => (t.main_type || '').toUpperCase() === 'INVESTMENTS' },
};

function HideBtn({ hidden, onToggle }) {
  return (
    <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); onToggle(); }} className="h-8 px-2 text-xs">
      {hidden ? <><EyeOff className="w-4 h-4 mr-1" />Show</> : <><Eye className="w-4 h-4 mr-1" />Hide</>}
    </Button>
  );
}

function UpcomingList({ items, emptyText, compareAmounts = false, onOpenTransaction }) {
  if (!items || items.length === 0) {
    return <p className="text-sm text-muted-foreground">{emptyText}</p>;
  }
  return (
    <div className="overflow-x-auto -mx-3 px-3">
      <div className="divide-y divide-border min-w-full w-max">
        <div className="flex items-center gap-3 py-2 text-xs font-medium text-muted-foreground">
          <div className="min-w-[120px] flex-1">Transaction</div>
          <div className="whitespace-nowrap">Due Date</div>
          <div className="whitespace-nowrap">Actual / Budget</div>
        </div>
        {items.map((u) => {
          const color = u.status === 'paid' ? 'text-emerald-600' : u.status === 'overdue' ? 'text-rose-600' : u.status === 'due_today' ? 'text-amber-700' : 'text-foreground';
          const badge = u.status === 'paid' ? 'Paid' : u.status === 'overdue' ? 'Overdue' : u.status === 'due_today' ? 'Due Today' : u.status === 'upcoming' ? 'Upcoming' : 'Unpaid';
          const badgeCls = u.status === 'paid'
            ? 'bg-emerald-100 text-emerald-700'
            : u.status === 'overdue'
              ? 'bg-rose-100 text-rose-700'
              : u.status === 'due_today'
                ? 'bg-yellow-100 text-yellow-800'
                : u.status === 'upcoming'
                  ? 'bg-sky-100 text-sky-700'
                  : 'bg-muted text-muted-foreground';
          const payCmp = !compareAmounts || !(u.actual > 0)
            ? null
            : u.actual > u.amount
              ? { label: 'Over Paid', cls: 'bg-red-600 text-white' }
              : u.actual < u.amount
                ? { label: 'Under Paid', cls: 'bg-green-600 text-white' }
                : null;
          return (
            <div
              key={u.c.id}
              onClick={onOpenTransaction ? () => onOpenTransaction(u) : undefined}
              className={`flex items-center gap-3 py-3 ${u.status === 'due_today' ? 'bg-yellow-50' : ''} ${onOpenTransaction ? 'cursor-pointer active:opacity-60' : ''}`}
            >
              <div className="min-w-0 flex-1">
                <div className={`text-sm font-medium truncate ${color}`}>{u.label}</div>
                <div className="text-xs text-muted-foreground">{u.c.category}</div>
              </div>
              <div className={`text-xs whitespace-nowrap ${color}`}>
                {u.due ? u.due.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : 'No date'}
              </div>
              <div className="flex items-center gap-2 whitespace-nowrap">
                <div className={`text-sm font-medium ${color}`}>{eur(u.actual)} / {u.amount > 0 ? eur(u.amount) : '—'}</div>
                <span className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-medium ${badgeCls}`}>{badge}</span>
                {payCmp && (
                  <span className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-medium whitespace-nowrap ${payCmp.cls}`}>{payCmp.label}</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { month, year } = usePeriod();
  const allMonths = month === 0;
  const qc = useQueryClient();
  const navigate = useNavigate();
  // Opens the row in the transaction dialog: an existing transaction for editing,
  // or a new one pre-filled with the row's category, amount and due date.
  const openTransaction = (u) => {
    if (u.txId) {
      navigate(`/transactions?tx=${u.txId}&from=upcoming`);
      return;
    }
    const params = new URLSearchParams({
      new: '1',
      from: 'upcoming',
      main_type: u.mainType || 'EXPENSES',
      category: u.c.category || '',
      subcategory: u.c.subcategory || '',
      amount: u.amount ? Number(u.amount).toFixed(2) : '',
    });
    if (u.due) {
      params.set('date', `${u.due.getFullYear()}-${String(u.due.getMonth() + 1).padStart(2, '0')}-${String(u.due.getDate()).padStart(2, '0')}`);
    }
    navigate(`/transactions?${params.toString()}`);
  };
  const [hidden, setHidden] = useState({ summary: true, upcoming: false });
  const [openSection, setOpenSection] = useState(null);
  const toggle = (k) => setHidden((h) => ({ ...h, [k]: !h[k] }));

  const { data: capitalRec = null } = useQuery({
    queryKey: ['capital', month, year],
    queryFn: async () => {
      if (allMonths) {
        const all = await base44.entities.Capital.filter({ year });
        return { amount: all.reduce((s, c) => s + (c.amount || 0), 0), aggregate: true };
      }
      const list = await base44.entities.Capital.filter({ month, year });
      return list[0] || null;
    },
  });

  const totalCapital = capitalRec?.amount || 0;
  const [capitalInput, setCapitalInput] = useState('');
  const [capitalFocused, setCapitalFocused] = useState(false);
  const [showCapital, setShowCapital] = useState(false);

  useEffect(() => {
    if (capitalRec && !capitalRec.aggregate) {
      setCapitalInput(capitalRec.amount != null ? String(capitalRec.amount) : '');
    } else {
      setCapitalInput('');
    }
  }, [capitalRec?.id, capitalRec?.amount, capitalRec?.aggregate]);

  async function commitCapital() {
    if (allMonths) return;
    const n = parseFloat(capitalInput) || 0;
    if (capitalRec?.id) {
      await base44.entities.Capital.update(capitalRec.id, { amount: n });
    } else {
      await base44.entities.Capital.create({ month, year, amount: n });
    }
    qc.invalidateQueries({ queryKey: ['capital', month, year] });
  }

  // While typing, show what was entered; once done, show the amount with 2 decimals.
  const capitalDisplay =
    capitalFocused || capitalInput === '' || !Number.isFinite(Number(capitalInput))
      ? withThousands(capitalInput)
      : withThousands(Number(capitalInput).toFixed(2));

  const { data: txs = [] } = useQuery({
    ...txsQuery(month, year),
    placeholderData: (prev) => prev,
  });
  const { data: budgets = [] } = useQuery({
    ...budgetsQuery(month, year),
    placeholderData: (prev) => prev,
  });
  // Setup > Categories decides which lines are Fixed, so budgets follow it.
  const { data: categories = [], isLoading: loadingCategories } = useQuery({
    queryKey: ['categories-all'],
    queryFn: () => base44.entities.Category.filter({}),
    staleTime: 30 * 60 * 1000, // categories rarely change; edits refresh them automatically
  });
  const fixedMap = useMemo(() => buildFixedMap(categories), [categories]);
  // Available Money always reflects the current calendar month, regardless of
  // the period selected in the header.
  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();
  // How far through the current calendar month we are (today counts as a completed day).
  const monthProgress = useMemo(() => {
    const d = new Date();
    const days = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    const day = d.getDate();
    return { day, days, left: days - day + 1, pct: Math.round((day / days) * 100) };
  }, []);
  // When the selected period IS the current month these share the queries above, so the
  // current-month figures cost no extra request.
  const isCurrentPeriod = !allMonths && month === currentMonth && year === currentYear;
  const { data: currentMonthTxs = [], isLoading: loadingCurrentMonthTxs } = useQuery(txsQuery(currentMonth, currentYear));
  const { data: currentMonthBudgets = [], isLoading: loadingCurrentMonthBudgets } = useQuery(budgetsQuery(currentMonth, currentYear));
  const { data: fetchedCurrentCapital = 0 } = useQuery({
    queryKey: ['capital-current-month', currentMonth, currentYear],
    queryFn: async () => {
      const list = await base44.entities.Capital.filter({ month: currentMonth, year: currentYear });
      return list[0]?.amount || 0;
    },
    // The selected-period capital query already holds this record.
    enabled: !isCurrentPeriod,
  });
  const currentMonthCapital = isCurrentPeriod ? (capitalRec?.amount || 0) : fetchedCurrentCapital;

  // Derived from the categories already loaded above: saves two requests and stays in sync when categories change.
  const dueCats = useMemo(
    () => categories.filter((c) => (c.main_type || '').toUpperCase() === 'EXPENSES' && c.due_day != null),
    [categories]
  );
  const incomeDueCats = useMemo(
    () => categories.filter((c) => (c.main_type || '').toUpperCase() === 'INCOME' && c.due_day != null),
    [categories]
  );
  const savingsDueCats = useMemo(
    () => categories.filter((c) => (c.main_type || '').toUpperCase() === 'SAVINGS' && c.due_day != null && c.active !== false),
    [categories]
  );
  const investmentsDueCats = useMemo(
    () => categories.filter((c) => (c.main_type || '').toUpperCase() === 'INVESTMENTS' && c.due_day != null && c.active !== false),
    [categories]
  );

  // Upcoming (not yet paid) transactions are plans, not real money movements, so they stay out of the totals,
  // chart and balance. They still appear in the Upcoming list. A missing status counts as completed.
  const actualTxs = useMemo(() => txs.filter((t) => t.status !== 'upcoming'), [txs]);

  const stats = useMemo(() => {
    // All-months view: a month's "Surplus" is only the previous month's leftover carried forward, which is
    // already inside that month's own income and expenses. Adding every one of them again inflated the year's
    // income and balance. Only the first surplus (money brought in from before the period) is real, so later
    // ones are left out here. A single-month view is unchanged (its surplus is that month's opening balance).
    const firstSurplusMonth = allMonths
      ? Math.min(
          13,
          ...actualTxs
            .filter((t) => (t.main_type || '').toUpperCase() === 'INCOME' && isSurplusIncomeSub(t.subcategory))
            .map((t) => t.month || 13)
        )
      : null;
    let mainIncome = 0, sideIncome = 0, surplus = 0, expenses = 0, savings = 0, investments = 0;
    for (const t of actualTxs) {
      const mt = (t.main_type || '').toUpperCase();
      if (mt === 'INCOME') {
        if (isSurplusIncomeSub(t.subcategory)) {
          if (!allMonths || (t.month || 13) === firstSurplusMonth) surplus += t.amount;
        }
        else if (isSideIncomeSub(t.subcategory)) sideIncome += t.amount;
        else mainIncome += t.amount;
      } else if (mt === 'INVESTMENTS') {
        investments += t.amount;
      } else if (mt.includes('SAVINGS')) {
        savings += t.amount;
      } else {
        expenses += t.amount;
      }
    }
    const income = mainIncome + sideIncome + surplus;
    return { mainIncome, sideIncome, surplus, income, expenses, savings, investments, net: income - expenses - savings - investments };
  }, [actualTxs, allMonths]);

  // Amounts tagged with the "Savings" subcategory come out of savings.
  const savingsDraws = useMemo(
    () => actualTxs.filter(isSavingsDraw).reduce((s, t) => s + (t.amount || 0), 0),
    [actualTxs]
  );

  // Spending budgets for the selected month only (exclude income & savings,
  // which aren't "spending") so it lines up with Total Spent.
  const totalBudget = budgets
    .filter((b) => {
      const mt = (b.main_type || '').toUpperCase();
      return mt !== 'INCOME' && mt !== 'SAVINGS' && mt !== 'INVESTMENTS' && !mt.includes('SAVINGS');
    })
    .reduce((s, b) => s + (b.amount || 0), 0);
  const expensesBudgets = budgets.filter((b) => (b.main_type || '').toUpperCase() === 'EXPENSES');
  const standardBudget = expensesBudgets.filter((b) => isFixed(b, fixedMap)).reduce((s, b) => s + (b.amount || 0), 0);
  const variableBudget = expensesBudgets.filter((b) => !isFixed(b, fixedMap)).reduce((s, b) => s + (b.amount || 0), 0);
  const budgetRemaining = totalBudget - stats.expenses;
  const expStandardKeys = useMemo(() => {
    const n = (s) => (s || '').trim().toUpperCase();
    const m = new Map();
    for (const b of budgets) {
      if ((b.main_type || '').toUpperCase() !== 'EXPENSES') continue;
      m.set(n(b.subcategory) || n(b.category), isFixed(b, fixedMap));
    }
    return m;
  }, [budgets, fixedMap]);
  const { standardActual, variableActual } = useMemo(() => {
    const n = (s) => (s || '').trim().toUpperCase();
    let sa = 0, va = 0;
    for (const t of actualTxs) {
      const mt = (t.main_type || '').toUpperCase();
      if (mt === 'INCOME' || mt === 'INVESTMENTS' || mt.includes('SAVINGS')) continue;
      const std = expStandardKeys.get(n(t.subcategory) || n(t.category));
      if (std === true) sa += t.amount;
      else if (std === false) va += t.amount;
    }
    return { standardActual: sa, variableActual: va };
  }, [actualTxs, expStandardKeys]);
  const standardVariance = standardBudget - standardActual;
  const variableVariance = variableBudget - variableActual;
  const currentMonthStats = useMemo(() => {
    let income = 0, expenses = 0, savings = 0, investments = 0;
    for (const t of currentMonthTxs) {
      // Upcoming transactions only affect Available Money once completed.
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
    return { income, expenses, savings, investments };
  }, [currentMonthTxs]);

  const availableMoneyNow =
    (currentMonthCapital || 0) + currentMonthStats.income - currentMonthStats.expenses - currentMonthStats.savings - currentMonthStats.investments;
  // Safety Net also follows the current calendar month.
  const currentMonthBudgetTotal = currentMonthBudgets
    .filter((b) => {
      const mt = (b.main_type || '').toUpperCase();
      return mt !== 'INCOME' && mt !== 'SAVINGS' && mt !== 'INVESTMENTS' && !mt.includes('SAVINGS');
    })
    .reduce((s, b) => s + (b.amount || 0), 0);
  const currentMonthBudgetRemaining = currentMonthBudgetTotal - currentMonthStats.expenses;
  const extraBudgetSafety = currentMonthBudgetRemaining < 0 ? 0 : availableMoneyNow - currentMonthBudgetRemaining;

  // Today's Daily Variable budget is snapshotted once a day in DailyBudget, then the
  // day's variable expenses are subtracted from it to give the remaining balance.
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const { data: todayBudget = null, isFetched: todayBudgetLoaded } = useQuery({
    queryKey: ['daily-budget', todayKey],
    queryFn: async () => {
      const list = await base44.entities.DailyBudget.filter({ date: todayKey });
      return list[0] || null;
    },
  });
  // Every budgeted expense bill that is not paid yet, plus the expenses saved as upcoming.
  const unpaidUpcomingExpenses = useMemo(() => {
    const fixedCats = categories.filter((c) => (c.main_type || '').toUpperCase() === 'EXPENSES' && c.is_standard === true && c.active !== false);
    const bills = buildUpcoming(dueCats, currentMonthBudgets, currentMonthTxs, 'EXPENSES', currentMonth, currentYear, false, fixedCats);
    let total = bills.filter((b) => !b.isPaid).reduce((s, b) => s + (b.amount || 0), 0);
    for (const t of currentMonthTxs) {
      if (t.status !== 'upcoming') continue;
      const mt = (t.main_type || '').toUpperCase();
      if (mt === 'INCOME' || mt.includes('SAVINGS')) continue;
      total += t.amount || 0;
    }
    return round2(total);
  }, [categories, dueCats, currentMonthBudgets, currentMonthTxs, currentMonth, currentYear]);

  // Today's allowance is Available Money minus every unpaid and upcoming expense, spread
  // over the days left including today. Today's own variable spending is added back here
  // and subtracted from the allowance afterwards, so it is only counted once.
  const dailyVariableFigures = useMemo(() => {
    let spentToday = 0;
    for (const t of currentMonthTxs) {
      if (t.status === 'upcoming' || t.date !== todayKey) continue;
      if ((t.main_type || '').toUpperCase() === 'EXPENSES' && !isFixed(t, fixedMap)) spentToday += t.amount || 0;
    }
    const cashLeft = round2(availableMoneyNow + spentToday - unpaidUpcomingExpenses);
    return { cashLeft, pool: cashLeft };
  }, [currentMonthTxs, availableMoneyNow, unpaidUpcomingExpenses, fixedMap, todayKey]);
  const todaysDailyBudget = round2(dailyVariableFigures.pool / monthProgress.left);
  const todayVariableSpent = useMemo(() => {
    let sum = 0;
    for (const t of currentMonthTxs) {
      if (t.status === 'upcoming' || t.date !== todayKey) continue;
      if ((t.main_type || '').toUpperCase() === 'EXPENSES' && !isFixed(t, fixedMap)) sum += t.amount || 0;
    }
    return round2(sum);
  }, [currentMonthTxs, fixedMap, todayKey]);
  const todayBalance = round2(todaysDailyBudget - todayVariableSpent);
  const creatingTodayRef = useRef(false);
  useEffect(() => {
    if (!todayBudgetLoaded || loadingCategories || loadingCurrentMonthTxs || loadingCurrentMonthBudgets) return;
    if (!todayBudget) {
      if (creatingTodayRef.current) return;
      creatingTodayRef.current = true;
      base44.entities.DailyBudget
        .create({
          date: todayKey,
          year: now.getFullYear(),
          month: now.getMonth() + 1,
          day: now.getDate(),
          budget: todaysDailyBudget,
          spent: todayVariableSpent,
          balance: todayBalance,
        })
        .then(() => {
          qc.invalidateQueries({ queryKey: ['daily-budget', todayKey] });
          qc.invalidateQueries({ queryKey: ['daily-budget-history'] });
        })
        .finally(() => { creatingTodayRef.current = false; });
      return;
    }
    if (
      (todayBudget.budget || 0) !== todaysDailyBudget ||
      (todayBudget.spent || 0) !== todayVariableSpent ||
      (todayBudget.balance || 0) !== todayBalance
    ) {
      const payload = { budget: todaysDailyBudget, spent: todayVariableSpent, balance: todayBalance };
      base44.entities.DailyBudget.update(todayBudget.id, payload);
      qc.setQueryData(['daily-budget', todayKey], { ...todayBudget, ...payload });
      qc.invalidateQueries({ queryKey: ['daily-budget-history'] });
    }
  }, [todayBudgetLoaded, todayBudget, loadingCategories, loadingCurrentMonthTxs, loadingCurrentMonthBudgets, todayKey, todaysDailyBudget, todayVariableSpent, todayBalance, qc]);
  // Recalculates today's saved allowance from the current month's variable figures.
  const [recalculating, setRecalculating] = useState(false);
  const recalcDailyBudget = async () => {
    if (recalculating) return;
    setRecalculating(true);
    const budget = round2(dailyVariableFigures.pool / monthProgress.left);
    const payload = { budget, spent: todayVariableSpent, balance: round2(budget - todayVariableSpent) };
    if (todayBudget?.id) {
      await base44.entities.DailyBudget.update(todayBudget.id, payload);
      qc.setQueryData(['daily-budget', todayKey], { ...todayBudget, ...payload });
    } else {
      const created = await base44.entities.DailyBudget.create({
        date: todayKey,
        year: now.getFullYear(),
        month: now.getMonth() + 1,
        day: now.getDate(),
        ...payload,
      });
      qc.setQueryData(['daily-budget', todayKey], created);
    }
    qc.invalidateQueries({ queryKey: ['daily-budget-history'] });
    setRecalculating(false);
  };
  // Every expense category marked Fixed shows in Upcoming Expenses.
  const fixedExpenseCats = useMemo(
    () => categories.filter((c) => (c.main_type || '').toUpperCase() === 'EXPENSES' && c.is_standard === true && c.active !== false),
    [categories]
  );
  const upcoming = useMemo(
    () => buildUpcoming(dueCats, budgets, txs, 'EXPENSES', month, year, allMonths, fixedExpenseCats),
    [dueCats, budgets, txs, month, year, allMonths, fixedExpenseCats]
  );
  const upcomingIncome = useMemo(
    () => buildUpcoming(incomeDueCats, budgets, txs, 'INCOME', month, year, allMonths),
    [incomeDueCats, budgets, txs, month, year, allMonths]
  );
  // Savings categories with a due day, budgeted for the month and not yet saved.
  const upcomingSavings = useMemo(
    () => buildUpcoming(savingsDueCats, budgets, txs, 'SAVINGS', month, year, allMonths),
    [savingsDueCats, budgets, txs, month, year, allMonths]
  );
  // Investment categories with a due day, budgeted for the month and not yet invested (same logic as Savings).
  const upcomingInvestments = useMemo(
    () => buildUpcoming(investmentsDueCats, budgets, txs, 'INVESTMENTS', month, year, allMonths),
    [investmentsDueCats, budgets, txs, month, year, allMonths]
  );

  // Transactions saved as upcoming, listed alongside the due categories.
  const upcomingTxRows = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return txs
      .filter((t) => t.status === 'upcoming')
      .map((t) => {
        const due = new Date(t.date);
        due.setHours(0, 0, 0, 0);
        const isOverdue = due < today;
        const isDueToday = due.getTime() === today.getTime();
        return {
          txId: t.id,
          c: { id: t.id, category: t.category || '' },
          amount: t.amount || 0,
          actual: 0,
          due,
          label: t.description || t.subcategory || t.category || 'Transaction',
          isOverdue,
          isPaid: false,
          status: isDueToday ? 'due_today' : (isOverdue ? 'overdue' : 'upcoming'),
          isIncome: (t.main_type || '').toUpperCase() === 'INCOME',
          isSavings: (t.main_type || '').toUpperCase().includes('SAVINGS'),
          isInvestments: (t.main_type || '').toUpperCase() === 'INVESTMENTS',
        };
      });
  }, [txs]);
  const upcomingExpenseItems = useMemo(
    () => [...upcoming, ...upcomingTxRows.filter((u) => !u.isIncome && !u.isSavings && !u.isInvestments)].sort((a, b) => b.due - a.due),
    [upcoming, upcomingTxRows]
  );
  // Money still owed on every upcoming expense that is not paid yet.
  const totalDue = useMemo(
    () =>
      round2(
        upcomingExpenseItems
          .filter((u) => u.status !== 'paid')
          .reduce((sum, u) => sum + Math.max((u.amount || 0) - (u.actual || 0), 0), 0)
      ),
    [upcomingExpenseItems]
  );
  const upcomingSavingsItems = useMemo(
    () => [...upcomingSavings, ...upcomingTxRows.filter((u) => u.isSavings)].sort((a, b) => b.due - a.due),
    [upcomingSavings, upcomingTxRows]
  );
  const upcomingInvestmentsItems = useMemo(
    () => [...upcomingInvestments, ...upcomingTxRows.filter((u) => u.isInvestments)].sort((a, b) => b.due - a.due),
    [upcomingInvestments, upcomingTxRows]
  );
  const upcomingIncomeItems = useMemo(
    () => [...upcomingIncome, ...upcomingTxRows.filter((u) => u.isIncome)].sort((a, b) => b.due - a.due),
    [upcomingIncome, upcomingTxRows]
  );

  // Overdue bills for the current calendar month, matching the overdue page.
  const overdueItems = useMemo(
    () => getOverdueItems(dueCats, currentMonthBudgets, currentMonthTxs, currentMonth, currentYear),
    [dueCats, currentMonthBudgets, currentMonthTxs, currentMonth, currentYear]
  );

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-2xl font-heading font-semibold">{allMonths ? `All Months ${year}` : `${MONTHS[month - 1]} ${year}`}</h2>
          <p className="text-sm text-muted-foreground">Track your spending against your budget.</p>
        </div>
        {overdueItems.length > 0 && (
          <button
            type="button"
            onClick={() => navigate('/overdue')}
            aria-label={`${overdueItems.length} overdue transactions`}
            className="relative shrink-0 w-11 h-11 rounded-full border border-border bg-card shadow-sm flex items-center justify-center text-rose-600 active:opacity-70 select-none"
          >
            <Bell className="w-5 h-5" />
            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-semibold flex items-center justify-center">
              {overdueItems.length}
            </span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2">
        <AvailableMoneyCard amount={availableMoneyNow} />

        <StartCapitalCard
          amount={allMonths ? currentMonthCapital : totalCapital}
          display={capitalDisplay}
          onChange={(e) => setCapitalInput(e.target.value.replace(/,/g, '').replace(/[^\d.]/g, ''))}
          onFocus={() => setCapitalFocused(true)}
          onBlur={() => { setCapitalFocused(false); commitCapital(); }}
          disabled={allMonths}
          placeholder={allMonths ? 'Select a month' : '0'}
          open={showCapital}
          onToggle={() => setShowCapital((v) => !v)}
        />

        <Card
          role="button"
          tabIndex={0}
          onClick={() => navigate('/safety-net')}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') navigate('/safety-net'); }}
          className="cursor-pointer select-none active:opacity-70"
        >
          <CardHeader className="flex flex-row items-center justify-between p-2.5 pb-1">
            <CardTitle className="text-[10px] font-medium text-muted-foreground">Safety Net</CardTitle>
            <div className="flex items-center gap-1">
              <div className="w-5 h-5 rounded-md flex items-center justify-center bg-blue-100 text-blue-700">
                <Shield className="w-3 h-3" />
              </div>
              <ChevronRight className="w-3 h-3 text-muted-foreground" />
            </div>
          </CardHeader>
          <CardContent className="p-2.5 pt-0">
            <div className="text-base font-heading font-semibold">{eur(extraBudgetSafety)}</div>
            <p className="text-[9px] text-muted-foreground mt-0.5 leading-tight">Available Money − Total Variance</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-2 gap-2 items-stretch">
        <RemainingMoneyCard
          remaining={round2(todaysDailyBudget * monthProgress.left)}
          budget={todaysDailyBudget}
          daysLeft={monthProgress.left}
        />
        <DailyVariableBudgetCard
          budget={todaysDailyBudget}
          spent={todayVariableSpent}
          balance={todayBalance}
          daysLeft={monthProgress.left}
          onRecalculate={recalcDailyBudget}
          recalculating={recalculating}
          onOpenHistory={() => navigate('/daily-budget')}
        />
      </div>

      <Card className="bg-green-50">
        <CardHeader className="cursor-pointer select-none" onClick={() => toggle('summary')}>
          <div className="flex items-center justify-between">
            <CardTitle>Summary</CardTitle>
            <HideBtn hidden={hidden.summary} onToggle={() => toggle('summary')} />
          </div>
        </CardHeader>
        {!hidden.summary && (
          <CardContent>
          <div className="grid grid-cols-3 gap-2">
            <div className="cursor-pointer" onClick={() => setOpenSection('mainIncome')}>
              <StatCard title="Main Income" value={stats.mainIncome} icon={TrendingUp} accent="bg-emerald-100 text-emerald-700" valueClass="text-emerald-600" />
            </div>
            <div className="cursor-pointer" onClick={() => setOpenSection('sideIncome')}>
              <StatCard title="Non-Taxable Funds" value={stats.sideIncome} icon={TrendingUp} accent="bg-teal-100 text-teal-700" valueClass="text-emerald-600" />
            </div>
            <div className="cursor-pointer" onClick={() => setOpenSection('surplus')}>
              <StatCard title="Surplus" value={stats.surplus} icon={Coins} accent="bg-cyan-100 text-cyan-700" valueClass="text-emerald-600" />
            </div>
            <div className="cursor-pointer" onClick={() => setOpenSection('expenses')}>
              <StatCard title="Expenses" value={stats.expenses} icon={TrendingDown} accent="bg-rose-100 text-rose-700" valueClass="text-rose-600" />
            </div>
            <div className="cursor-pointer" onClick={() => setOpenSection('savings')}>
              <StatCard title="Savings" value={stats.savings - savingsDraws} icon={PiggyBank} accent="bg-blue-100 text-blue-700" valueClass="text-orange-500" />
            </div>
            <div className="cursor-pointer" onClick={() => setOpenSection('investments')}>
              <StatCard title="Investments" value={stats.investments} icon={PiggyBank} accent="bg-indigo-100 text-indigo-700" valueClass="text-orange-500" />
            </div>
          </div>
          {openSection && (
            <SummaryDetailsDialog
              open={!!openSection}
              onOpenChange={(o) => { if (!o) setOpenSection(null); }}
              year={year}
              totalLabel={openSection === 'savings' ? 'Net Savings' : `Total ${SECTION_CONFIG[openSection].title}`}
              savingsBreakdown={openSection === 'savings'}
              {...SECTION_CONFIG[openSection]}
            />
          )}
          </CardContent>
        )}
      </Card>

      <Card className="bg-green-50">
        <CardHeader className="cursor-pointer select-none" onClick={() => toggle('budgetSummary')}>
          <div className="flex items-center justify-between">
            <CardTitle>Budget Summary</CardTitle>
            <HideBtn hidden={hidden.budgetSummary} onToggle={() => toggle('budgetSummary')} />
          </div>
        </CardHeader>
        {!hidden.budgetSummary && (
        <CardContent>
          <Tabs defaultValue="total">
            <TabsList className="w-full">
              <TabsTrigger value="total" className="flex-1">Total</TabsTrigger>
              <TabsTrigger value="standard" className="flex-1 text-xs sm:text-sm">{FIXED_LABEL}</TabsTrigger>
              <TabsTrigger value="variable" className="flex-1 text-xs sm:text-sm">{VARIABLE_LABEL}</TabsTrigger>
            </TabsList>
            <TabsContent value="total" className="mt-4">{summaryRows(totalBudget, stats.expenses, budgetRemaining, 'Total')}</TabsContent>
            <TabsContent value="standard" className="mt-4">{summaryRows(standardBudget, standardActual, standardVariance, FIXED_LABEL)}</TabsContent>
            <TabsContent value="variable" className="mt-4">{summaryRows(variableBudget, variableActual, variableVariance, VARIABLE_LABEL)}</TabsContent>
          </Tabs>
          <div className="mt-4 pt-3 border-t border-border">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-semibold">{monthProgress.pct}%</span>
              <span className="text-muted-foreground">{MONTHS[currentMonth - 1]} completed</span>
            </div>
            <div
              className="h-2.5 w-full rounded-full bg-muted overflow-hidden"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={monthProgress.pct}
              aria-label={`${MONTHS[currentMonth - 1]} completion`}
            >
              <div className="h-full rounded-full bg-violet-500 transition-all" style={{ width: `${monthProgress.pct}%` }} />
            </div>
            <p className="text-[10px] text-muted-foreground mt-1">Day {monthProgress.day} of {monthProgress.days}</p>
          </div>

        </CardContent>
        )}
      </Card>

      <Card className="bg-amber-50">
        <CardHeader className="cursor-pointer select-none" onClick={() => toggle('upcoming')}>
          <div className="flex items-center justify-between">
            <CardTitle>Upcoming Transactions</CardTitle>
            <HideBtn hidden={hidden.upcoming} onToggle={() => toggle('upcoming')} />
          </div>
        </CardHeader>
        {!hidden.upcoming && (
          <CardContent>
            {allMonths ? (
              <p className="text-sm text-muted-foreground">Select a specific month to view upcoming transactions.</p>
            ) : (
              <Tabs defaultValue="expenses">
                <TabsList className="grid w-full grid-cols-4 h-auto">
                  <TabsTrigger value="expenses" className="px-1 text-xs sm:text-sm"><span className="hidden sm:inline">Upcoming&nbsp;</span>Expenses</TabsTrigger>
                  <TabsTrigger value="income" className="px-1 text-xs sm:text-sm"><span className="hidden sm:inline">Upcoming&nbsp;</span>Income</TabsTrigger>
                  <TabsTrigger value="savings" className="px-1 text-xs sm:text-sm"><span className="hidden sm:inline">Upcoming&nbsp;</span>Savings</TabsTrigger>
                  <TabsTrigger value="investments" className="px-1 text-xs sm:text-sm"><span className="hidden sm:inline">Upcoming&nbsp;</span>Investments</TabsTrigger>
                </TabsList>
                <TabsContent value="expenses" className="mt-4">
                  <div className="mb-3 rounded-lg bg-red-100 border border-red-200 px-4 py-3 flex items-center justify-between gap-3 shadow-sm">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold uppercase tracking-wide text-red-700">Total Due</p>
                      <p className="text-[10px] text-red-600/80 leading-tight">Unpaid upcoming expenses</p>
                    </div>
                    <p className="text-xl font-heading font-semibold text-red-700 whitespace-nowrap">{eur(totalDue)}</p>
                  </div>
                  <UpcomingList items={upcomingExpenseItems} emptyText="No upcoming expenses with a due date set." compareAmounts onOpenTransaction={openTransaction} />
                </TabsContent>
                <TabsContent value="income" className="mt-4">
                  <UpcomingList items={upcomingIncomeItems} emptyText="No upcoming income with a due date set." onOpenTransaction={openTransaction} />
                </TabsContent>
                <TabsContent value="savings" className="mt-4">
                  <UpcomingList items={upcomingSavingsItems} emptyText="No upcoming savings with a due date set." compareAmounts onOpenTransaction={openTransaction} />
                </TabsContent>
                <TabsContent value="investments" className="mt-4">
                  <UpcomingList items={upcomingInvestmentsItems} emptyText="No upcoming investments with a due date set." compareAmounts onOpenTransaction={openTransaction} />
                </TabsContent>
              </Tabs>
            )}
          </CardContent>
        )}
      </Card>

    </div>
  );
}