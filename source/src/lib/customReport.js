// Shared rules for saved custom reports: which transactions a report covers and
// how its rows are grouped, so the screen and the PDF/Excel exports always agree.

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

const norm = (s) => (s || '').trim().toUpperCase();

export const MAIN_TYPE_OPTIONS = [
  { value: 'EXPENSES', label: 'Expenses' },
  { value: 'INCOME', label: 'Income' },
  { value: 'SAVINGS', label: 'Savings' },
  { value: 'INVESTMENTS', label: 'Investments' },
];

export const GROUP_BY_OPTIONS = [
  { value: 'month', label: 'Month' },
  { value: 'category', label: 'Category' },
];

// One bucket per transaction, matching the app's own rules for main types.
export function mainTypeBucket(mainType) {
  const mt = norm(mainType);
  if (mt === 'INCOME') return 'INCOME';
  if (mt === 'INVESTMENTS') return 'INVESTMENTS';
  if (mt.includes('SAVINGS')) return 'SAVINGS';
  return 'EXPENSES';
}

export function categoryLabel(t) {
  return (t.subcategory || t.category || 'Uncategorised').trim();
}

export function filterReportTxs(txs, report) {
  const types = report.main_types && report.main_types.length
    ? report.main_types
    : MAIN_TYPE_OPTIONS.map((o) => o.value);
  const cats = new Set((report.categories || []).map(norm));
  const cards = new Set((report.card_types || []).map(norm));
  return (txs || []).filter((t) => {
    if (!report.include_upcoming && t.status === 'upcoming') return false;
    if (!types.includes(mainTypeBucket(t.main_type))) return false;
    if (cats.size > 0 && !cats.has(norm(categoryLabel(t)))) return false;
    if (cards.size > 0 && !cards.has(norm(t.credit_card_type))) return false;
    return true;
  });
}

function monthOf(t) {
  const [y, m] = String(t.date || '').slice(0, 10).split('-').map(Number);
  const year = y || t.year;
  const month = m || t.month;
  if (!year || !month) return { key: 'unknown', label: 'Unknown date', sort: 0 };
  return {
    key: `${year}-${String(month).padStart(2, '0')}`,
    label: `${MONTHS[month - 1]} ${year}`,
    sort: year * 100 + month,
  };
}

export function buildReportRows(txs, groupBy) {
  const map = new Map();
  for (const t of txs) {
    const g = groupBy === 'category'
      ? { key: norm(categoryLabel(t)) || 'UNCATEGORISED', label: categoryLabel(t), sort: 0 }
      : monthOf(t);
    if (!map.has(g.key)) map.set(g.key, { key: g.key, label: g.label, sort: g.sort || 0, total: 0, count: 0, wolt: 0, card: 0 });
    const row = map.get(g.key);
    row.total += t.amount || 0;
    row.count += 1;
    if (t.wolt_order) row.wolt += 1;
    if (t.is_credit_card) row.card += 1;
  }
  const rows = [...map.values()];
  if (groupBy === 'category') rows.sort((a, b) => b.total - a.total);
  else rows.sort((a, b) => b.sort - a.sort);
  return rows;
}

export const reportTotal = (rows) => rows.reduce((s, r) => s + r.total, 0);
export const reportCount = (rows) => rows.reduce((s, r) => s + r.count, 0);

export function reportRangeLabel(report) {
  const fmt = (value) => {
    if (!value) return '';
    const [y, m, d] = String(value).slice(0, 10).split('-').map(Number);
    if (!y || !m || !d) return value;
    return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  };
  const from = fmt(report.date_from);
  const to = fmt(report.date_to);
  if (from && to) return `${from} – ${to}`;
  return from || to || 'No period set';
}

export function reportSummary(report) {
  const types = (report.main_types || []).length
    ? MAIN_TYPE_OPTIONS.filter((o) => report.main_types.includes(o.value)).map((o) => o.label).join(', ')
    : 'All types';
  const cats = (report.categories || []).length ? `${report.categories.length} categories` : 'All categories';
  const cards = report.card_types || [];
  const card = cards.length ? ` · ${cards.length === 1 ? cards[0] : `${cards.length} card types`}` : '';
  return `${types} · ${cats}${card}`;
}

export function eur(n) {
  return '€' + (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// The columns a report can show. A saved report keeps its own list, so columns
// can be added, renamed and removed without touching the app's categories.
export const FIELD_OPTIONS = [
  { key: 'group', label: 'Group' },
  { key: 'count', label: 'Transactions' },
  { key: 'total', label: 'Total' },
  { key: 'average', label: 'Average' },
  { key: 'share', label: 'Share of total' },
  { key: 'wolt', label: 'Wolt orders' },
  { key: 'card', label: 'Credit card' },
];

export const DEFAULT_FIELDS = [
  { key: 'group', label: 'Group' },
  { key: 'count', label: 'Transactions' },
  { key: 'total', label: 'Total' },
];

export function reportFields(report) {
  const known = (key) => FIELD_OPTIONS.find((o) => o.key === key);
  const saved = (Array.isArray(report && report.fields) ? report.fields : [])
    .filter((f) => f && known(f.key))
    .map((f) => ({ key: f.key, label: (f.label || '').trim() || known(f.key).label }));
  // Reports saved before columns existed keep the original three.
  if (saved.length > 0) return saved;
  const groupLabel = report && report.group_by === 'category' ? 'Category' : 'Month';
  return DEFAULT_FIELDS.map((f) => ({ ...f, label: f.key === 'group' ? groupLabel : f.label }));
}

export function fieldText(field, row, total) {
  switch (field.key) {
    case 'group': return row.label;
    case 'count': return String(row.count);
    case 'total': return eur(row.total);
    case 'average': return eur(row.count ? row.total / row.count : 0);
    case 'share': return total > 0 ? `${((row.total / total) * 100).toFixed(1)}%` : '0%';
    case 'wolt': return String(row.wolt || 0);
    case 'card': return String(row.card || 0);
    default: return '';
  }
}

export function fieldTotalText(field, total, count, rows = []) {
  switch (field.key) {
    case 'group': return 'Total';
    case 'count': return String(count);
    case 'total': return eur(total);
    case 'average': return eur(count ? total / count : 0);
    case 'share': return total > 0 ? '100%' : '0%';
    case 'wolt': return String(rows.reduce((s, r) => s + (r.wolt || 0), 0));
    case 'card': return String(rows.reduce((s, r) => s + (r.card || 0), 0));
    default: return '';
  }
}

export function fieldRaw(field, row, total) {
  switch (field.key) {
    case 'group': return row.label;
    case 'count': return row.count;
    case 'total': return Number((row.total || 0).toFixed(2));
    case 'average': return Number((row.count ? row.total / row.count : 0).toFixed(2));
    case 'share': return total > 0 ? `${((row.total / total) * 100).toFixed(1)}%` : '0%';
    case 'wolt': return row.wolt || 0;
    case 'card': return row.card || 0;
    default: return '';
  }
}

export function fieldRawTotal(field, total, count, rows = []) {
  switch (field.key) {
    case 'group': return 'Total';
    case 'count': return count;
    case 'total': return Number((total || 0).toFixed(2));
    case 'average': return Number((count ? total / count : 0).toFixed(2));
    case 'share': return total > 0 ? '100%' : '0%';
    case 'wolt': return rows.reduce((s, r) => s + (r.wolt || 0), 0);
    case 'card': return rows.reduce((s, r) => s + (r.card || 0), 0);
    default: return '';
  }
}