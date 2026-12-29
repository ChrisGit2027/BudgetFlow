import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { budgetsQuery, categoriesQuery, txsQuery } from '@/lib/periodQueries';

// Once the current screen has finished loading, quietly load the other screens' code
// in the background so switching pages feels instant. Data is only warmed through the
// shared period queries, so anything already on screen is a cache hit, not a new download.
export function usePrefetch(month, year) {
  const qc = useQueryClient();

  // Page code (small files) — once, shortly after the first screen is shown.
  useEffect(() => {
    const run = () => {
      import('@/pages/Dashboard').catch(() => {});
      import('@/pages/Transactions').catch(() => {});
      import('@/pages/Reports').catch(() => {});
      import('@/pages/Budgets').catch(() => {});
    };
    const id = setTimeout(run, 1500);
    return () => clearTimeout(id);
  }, []);

  // Data for the selected period — again whenever the period changes.
  useEffect(() => {
    const run = () => {
      qc.prefetchQuery(categoriesQuery);
      qc.prefetchQuery(txsQuery(month, year));
      qc.prefetchQuery(budgetsQuery(month, year));
      // Setup and Safety Net read the whole year of budgets (the largest download
      // in the app), so it is warmed here instead of waiting for the first visit.
      qc.prefetchQuery(budgetsQuery(0, year));
    };
    const id = setTimeout(run, 2000);
    return () => clearTimeout(id);
  }, [qc, month, year]);
}