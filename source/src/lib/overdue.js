// Overdue expense items for a given month: due categories that have passed their
// due day without a matching payment, plus upcoming transactions dated in the past.
export function getOverdueItems(dueCats, budgets, txs, month, year) {
  const norm = (s) => (s || '').trim().toLowerCase();
  const isExpense = (t) => {
    const mt = (t.main_type || '').toUpperCase();
    return mt !== 'INCOME' && mt !== 'INVESTMENTS' && !mt.includes('SAVINGS');
  };
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const daysBetween = (from, to) => Math.round((to - from) / 86400000);
  const parseDate = (value) => {
    const parts = String(value || '').slice(0, 10).split('-').map(Number);
    if (parts.length !== 3 || parts.some((n) => isNaN(n))) return null;
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    d.setHours(0, 0, 0, 0);
    return d;
  };

  const budMap = {};
  for (const b of budgets || []) {
    if ((b.main_type || '').toUpperCase() !== 'EXPENSES') continue;
    const key = norm(b.subcategory) || norm(b.category);
    budMap[key] = (budMap[key] || 0) + (b.amount || 0);
  }

  // A category's bill is skipped once it has a completed expense transaction this month, or a planned
  // payment that is itself overdue: that payment is listed below, so the bill would be counted twice.
  const paidKeys = new Set();
  for (const t of txs || []) {
    if (!isExpense(t)) continue;
    if (t.status === 'upcoming') {
      const planned = parseDate(t.date);
      if (!planned || planned >= today) continue;
    }
    const key = norm(t.subcategory) || norm(t.category);
    if (key) paidKeys.add(key);
  }

  const items = [];
  for (const c of dueCats || []) {
    if (!c.due_day) continue;
    const key = norm(c.subcategory) || norm(c.category);
    if (paidKeys.has(key)) continue;
    const amount = budMap[key] || 0;
    if (amount <= 0) continue;
    const due = new Date(year, month - 1, c.due_day);
    due.setHours(0, 0, 0, 0);
    if (due >= today) continue;
    items.push({
      id: c.id,
      label: c.subcategory || c.category,
      category: c.category,
      subcategory: c.subcategory || '',
      due,
      amount,
      daysOverdue: daysBetween(due, today),
    });
  }

  for (const t of txs || []) {
    if (t.status !== 'upcoming' || !isExpense(t)) continue;
    const due = parseDate(t.date);
    if (!due || due >= today) continue;
    items.push({
      id: t.id,
      txId: t.id,
      label: t.description || t.subcategory || t.category || 'Transaction',
      category: t.category,
      subcategory: t.subcategory || '',
      description: t.description || '',
      due,
      amount: t.amount || 0,
      daysOverdue: daysBetween(due, today),
    });
  }

  return items.sort((a, b) => b.daysOverdue - a.daysOverdue);
}