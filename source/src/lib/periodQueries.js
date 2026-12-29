import { base44 } from '@/api/base44Client';

// One cache entry per entity and period, where month 0 means the whole year.
// Every screen asks for its data through these helpers, so the same records are
// downloaded once and shared by the Dashboard, Transactions, Setup, Safety Net
// and the summary dialogs instead of being fetched again under another key.
export const txsQuery = (month, year) => ({
  queryKey: ['txs', month, year],
  queryFn: () => base44.entities.Transaction.filter(month === 0 ? { year } : { month, year }),
});

export const budgetsQuery = (month, year) => ({
  queryKey: ['budgets', month, year],
  queryFn: () => base44.entities.Budget.filter(month === 0 ? { year } : { month, year }),
});

export const categoriesQuery = {
  queryKey: ['categories-all'],
  queryFn: () => base44.entities.Category.filter({}),
  staleTime: 30 * 60 * 1000,
};