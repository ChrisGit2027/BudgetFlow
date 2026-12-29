const MAIN_INCOME_SUBS = ['Payroll', 'Payroll additional'];
const SIDE_INCOME_SUBS = ['Other funds', 'Bank of Parents', 'Savings'];
const SURPLUS_INCOME_SUBS = ['Surplus Previous Month'];

const SUB_LABELS = [...MAIN_INCOME_SUBS, ...SIDE_INCOME_SUBS, ...SURPLUS_INCOME_SUBS].reduce((m, x) => {
  m[x.toLowerCase()] = x;
  return m;
}, {});

function norm(s) {
  return (s || '').trim().toLowerCase();
}

export function isMainIncomeSub(subcategory) {
  return MAIN_INCOME_SUBS.some((x) => norm(x) === norm(subcategory));
}

export function isSideIncomeSub(subcategory) {
  return SIDE_INCOME_SUBS.some((x) => norm(x) === norm(subcategory));
}

export function isSurplusIncomeSub(subcategory) {
  return SURPLUS_INCOME_SUBS.some((x) => norm(x) === norm(subcategory));
}

export function incomeCategoryLabel(subcategory) {
  return isSideIncomeSub(subcategory) ? 'Non-Taxable Funds' : 'Main Income';
}

export function normalizeIncomeSubLabel(sub) {
  const s = norm(sub);
  return SUB_LABELS[s] || (sub || '');
}