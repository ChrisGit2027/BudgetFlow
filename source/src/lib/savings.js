// A transaction tagged with the "Savings" subcategory (Non-Taxable Funds)
// represents money taken out of savings, so it is deducted from the total.
// Deductions count for every withdrawal from the start of 2026, so the year's
// savings total reflects all money taken out, not just recent withdrawals.
export const SAVINGS_DEDUCTION_START = '2026-01-01';

export const isSavingsDraw = (t) => {
  if ((t.subcategory || '').trim().toLowerCase() !== 'savings') return false;
  if ((t.main_type || '').toUpperCase().includes('SAVINGS')) return false;
  const date = (t.date || '').slice(0, 10);
  return date >= SAVINGS_DEDUCTION_START;
};