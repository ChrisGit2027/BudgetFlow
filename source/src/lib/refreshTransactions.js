// Every screen that shows transaction figures keeps its own cache entry.
// After a transaction is added, edited or deleted, all of them are refreshed
// so the history, summaries and balances never show the old values.
// All transaction views share the ['txs', month, year] cache entries (see periodQueries),
// so invalidating the prefix refreshes every one of them with a single download.
const TRANSACTION_QUERY_KEYS = [
  'txs',
];

export function invalidateTransactionQueries(qc) {
  TRANSACTION_QUERY_KEYS.forEach((key) => qc.invalidateQueries({ queryKey: [key] }));
}