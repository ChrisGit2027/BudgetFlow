// Master categories always display in this order; anything else follows alphabetically.
export const MAIN_TYPE_ORDER = ['INCOME', 'EXPENSES', 'SAVINGS', 'INVESTMENTS', 'DEBTS'];

export function mainTypeRank(mainType) {
  const i = MAIN_TYPE_ORDER.indexOf((mainType || '').trim().toUpperCase());
  return i === -1 ? MAIN_TYPE_ORDER.length : i;
}