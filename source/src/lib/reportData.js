import { isSavingsDraw } from '@/lib/savings';

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

const norm = (s) => (s || '').trim().toUpperCase();

function parseDate(value) {
  const parts = String(value || '').slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => isNaN(n))) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

const shortDate = (d) => d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });

// Adds one transaction to a totals row, using the same rules as the Dashboard:
// upcoming transactions are plans, so they stay out; investments are money moved, not spent.
function addTotals(row, t) {
  const mt = norm(t.main_type);
  const amount = t.amount || 0;
  if (mt === 'INCOME') row.income += amount;
  else if (mt === 'INVESTMENTS') row.investments += amount;
  else if (mt.includes('SAVINGS')) row.savings += amount;
  else row.spent += amount;
  if (isSavingsDraw(t)) row.savings -= amount;
}

function totalsOf(rows) {
  return rows.reduce(
    (acc, r) => ({
      spent: acc.spent + r.spent,
      income: acc.income + r.income,
      savings: acc.savings + r.savings,
      investments: acc.investments + r.investments,
    }),
    { spent: 0, income: 0, savings: 0, investments: 0 }
  );
}

export function buildMonthlyRows(txs, year) {
  const rows = MONTHS.map((label, i) => ({ key: `m${i + 1}`, label, month: i + 1, spent: 0, income: 0, savings: 0, investments: 0 }));
  for (const t of txs) {
    if (t.status === 'upcoming') continue;
    const d = parseDate(t.date);
    const m = t.month || (d ? d.getMonth() + 1 : 0);
    const row = rows[m - 1];
    if (row) addTotals(row, t);
  }
  return { rows, total: totalsOf(rows) };
}

export function buildWeeklyRows(txs, month, year) {
  const start = month === 0 ? new Date(year, 0, 1) : new Date(year, month - 1, 1);
  const end = month === 0 ? new Date(year, 11, 31) : new Date(year, month, 0);

  const rows = [];
  const cursor = new Date(start);
  // Weeks run Monday to Sunday; the first and last are clipped to the period.
  cursor.setDate(cursor.getDate() - ((cursor.getDay() + 6) % 7));
  while (cursor <= end) {
    const wStart = cursor < start ? new Date(start) : new Date(cursor);
    const wEnd = new Date(cursor);
    wEnd.setDate(wEnd.getDate() + 6);
    if (wEnd > end) wEnd.setTime(end.getTime());
    rows.push({ key: `w${rows.length}`, start: wStart, end: wEnd, spent: 0, income: 0, savings: 0, investments: 0 });
    cursor.setDate(cursor.getDate() + 7);
  }

  for (const t of txs) {
    if (t.status === 'upcoming') continue;
    const d = parseDate(t.date);
    if (!d) continue;
    const row = rows.find((r) => d >= r.start && d <= r.end);
    if (row) addTotals(row, t);
  }

  const filled = rows
    .filter((r) => r.spent || r.income || r.savings || r.investments)
    .map((r) => ({ ...r, label: `${shortDate(r.start)} – ${shortDate(r.end)}` }));

  return { rows: filled, total: totalsOf(filled) };
}