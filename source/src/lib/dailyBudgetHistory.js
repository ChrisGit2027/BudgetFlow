import { isFixed } from '@/lib/fixed';
import { isSurplusIncomeSub } from '@/lib/incomeCategories';

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const monthKey = (date) => (date || '').slice(0, 7);
const isVariableExpense = (line, fixedMap) =>
  (line.main_type || '').toUpperCase() === 'EXPENSES' && !isFixed(line, fixedMap);

// Builds the daily budget history from the transactions' own dates.
// Every day with variable spending appears, whether or not the app saved an
// allowance that day, and each day's spending always comes from its transactions.
export default function buildHistoryDays({ snapshots = [], txs = [], budgets = [], capitals = [], fixedMap }) {
  // The allowance saved for a day; if a day was saved twice, the record that was
  // kept up to date wins, so a stale duplicate can't override the real one.
  const saved = new Map();
  const savedAt = new Map();
  for (const s of snapshots) {
    if (!s.date) continue;
    const at = String(s.updated_date || s.created_date || '');
    if (!savedAt.has(s.date) || at > savedAt.get(s.date)) {
      savedAt.set(s.date, at);
      saved.set(s.date, s.budget || 0);
    }
  }

  const variableBudget = new Map();
  const fixedBudget = new Map();
  for (const b of budgets) {
    if ((b.main_type || '').toUpperCase() !== 'EXPENSES') continue;
    const k = `${b.year}-${String(b.month).padStart(2, '0')}`;
    if (isVariableExpense(b, fixedMap)) {
      variableBudget.set(k, (variableBudget.get(k) || 0) + (b.amount || 0));
    } else {
      fixedBudget.set(k, (fixedBudget.get(k) || 0) + (b.amount || 0));
    }
  }
  const capital = new Map();
  for (const c of capitals) {
    capital.set(`${c.year}-${String(c.month).padStart(2, '0')}`, c.amount || 0);
  }

  // Transactions are grouped under the date they were made, never the day they were entered.
  const byDate = new Map();
  for (const t of txs) {
    if (!t.date || t.status === 'upcoming') continue;
    if (!byDate.has(t.date)) byDate.set(t.date, []);
    byDate.get(t.date).push(t);
  }
  const dates = [...byDate.keys()].sort();
  const daySpending = (date) => (byDate.get(date) || []).filter((t) => isVariableExpense(t, fixedMap));
  const spentOn = (date) => round2(daySpending(date).reduce((s, t) => s + (t.amount || 0), 0));

  // That month's figures up to (not including) a day: what the app's own daily formula needs.
  const totalsBefore = (date) => {
    const month = monthKey(date);
    const out = { exp: 0, variable: 0, income: 0, savings: 0, investments: 0 };
    for (const d of dates) {
      if (d >= date) break;
      if (monthKey(d) !== month) continue;
      for (const t of byDate.get(d)) {
        const mt = (t.main_type || '').toUpperCase();
        const amount = t.amount || 0;
        if (mt === 'EXPENSES') {
          out.exp += amount;
          if (!isFixed(t, fixedMap)) out.variable += amount;
        } else if (mt === 'INCOME') {
          if (!isSurplusIncomeSub(t.subcategory)) out.income += amount;
        } else if (mt === 'INVESTMENTS') {
          out.investments += amount;
        } else if (mt.includes('SAVINGS')) {
          out.savings += amount;
        }
      }
    }
    return out;
  };

  // The saved allowance when the day was recorded; otherwise the same allowance the
  // Dashboard would have calculated for that day, so no spending day is left out.
  const allowanceFor = (date) => {
    if (saved.has(date)) return saved.get(date);
    const [y, m, d] = date.split('-').map(Number);
    if (!y || !m || !d) return null;
    const month = monthKey(date);
    const before = totalsBefore(date);
    const daysInMonth = new Date(y, m, 0).getDate();
    // Same rule as the Dashboard: the larger of the variable budget left and the
    // cash actually free for variable spending, over the days left including today.
    const daysLeft = daysInMonth - d + 1;
    const variableLeft = (variableBudget.get(month) || 0) - before.variable;
    const cashLeft =
      (capital.get(month) || 0) +
      before.income -
      before.savings -
      before.investments -
      (fixedBudget.get(month) || 0) -
      before.variable;
    return round2(Math.max(variableLeft, cashLeft) / daysLeft);
  };

  // Every day with variable spending, plus every day an allowance was saved.
  const dayDates = [...new Set([...saved.keys(), ...dates.filter((d) => spentOn(d) > 0)])]
    .sort()
    .reverse();

  return dayDates.map((date) => {
    const budget = allowanceFor(date);
    const spent = spentOn(date);
    return {
      date,
      budget,
      spent,
      balance: budget == null ? null : round2(budget - spent),
      txs: [...daySpending(date)].sort((a, b) => (b.amount || 0) - (a.amount || 0)),
    };
  });
}