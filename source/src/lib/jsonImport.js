// Reads a BudgetFlow JSON backup so the import screen can show what it holds
// before anything is written. Mirrors the collection names the importer accepts.

export const BACKUP_LABELS = {
  Transaction: 'transactions',
  Budget: 'budgets',
  Capital: 'starting capital entries',
  DailyBudget: 'daily budget days',
  Category: 'categories',
  CustomReport: 'custom reports',
};

const COLLECTIONS = [
  { key: 'Transaction', label: 'Transactions' },
  { key: 'Budget', label: 'Budgets' },
  { key: 'Capital', label: 'Starting capital' },
  { key: 'DailyBudget', label: 'Daily budget days' },
  { key: 'Category', label: 'Categories' },
  { key: 'CustomReport', label: 'Custom reports' },
];

function findList(source, name) {
  const wanted = [name.toLowerCase(), `${name.toLowerCase()}s`];
  if (name === 'Category') wanted.push('categories');
  for (const [key, value] of Object.entries(source || {})) {
    if (Array.isArray(value) && wanted.includes(key.toLowerCase())) return value;
  }
  return [];
}

export function parseBackup(text) {
  try {
    return { data: JSON.parse(text), error: '' };
  } catch {
    return { data: null, error: 'That file is not valid JSON.' };
  }
}

export function summarizeBackup(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { error: 'This file does not look like a BudgetFlow backup.', rows: [], total: 0 };
  }
  const hasTopLevel = COLLECTIONS.some((c) => findList(data, c.key).length > 0);
  const source = !hasTopLevel && data.data && typeof data.data === 'object' && !Array.isArray(data.data)
    ? data.data
    : data;

  const rows = COLLECTIONS
    .map((c) => ({ label: c.label, count: findList(source, c.key).length }))
    .filter((row) => row.count > 0);

  return { rows, total: rows.reduce((sum, row) => sum + row.count, 0), error: '' };
}