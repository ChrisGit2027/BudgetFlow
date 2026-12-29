// Today as YYYY-MM-DD from the device's own calendar day, so near midnight it
// never falls back to yesterday (which a UTC date would).
export function todayLocalISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// A transaction dated after today (compared date-only, in local time).
export function isFutureTransaction(t) {
  if (!t || !t.date) return false;
  const parts = String(t.date).slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => isNaN(n))) return false;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return d > today;
}

// Row background for a transaction: future ones are greyed out.
export function futureRowClass(t, fallback = '') {
  return isFutureTransaction(t) ? 'bg-gray-100' : fallback;
}