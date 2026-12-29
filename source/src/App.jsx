import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { ThemeProvider } from 'next-themes';
import { BrowserRouter as Router, Route, Routes, Navigate } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import ScrollToTop from './components/ScrollToTop';
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Layout from '@/components/Layout';
import LockScreen, { SetPinScreen } from '@/components/LockScreen';
import { RestoreCard } from '@/pages/MyData';
import { Button } from '@/components/ui/button';
import { hasPin } from '@/lib/pin';
import { countAll, getMeta, setMeta } from '@/lib/localDb';

const Dashboard = lazy(() => import('@/pages/Dashboard'));
const Transactions = lazy(() => import('@/pages/Transactions'));
const Reports = lazy(() => import('@/pages/Reports'));
const Budgets = lazy(() => import('@/pages/Budgets'));
const OverdueTransactions = lazy(() => import('@/pages/OverdueTransactions'));
const SafetyNet = lazy(() => import('@/pages/SafetyNet'));
const DailyBudgetHistory = lazy(() => import('@/pages/DailyBudgetHistory'));
const MyData = lazy(() => import('@/pages/MyData'));
const Settings = lazy(() => import('@/pages/Settings'));

const PageLoader = () => (
  <div className="flex items-center justify-center py-16">
    <div className="w-6 h-6 border-[3px] border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
  </div>
);

const AUTO_LOCK_MS = 60 * 1000;

// First start with an empty phone: restore a backup, or start with no data.
function FirstRun({ onDone }) {
  return (
    <div className="min-h-screen bg-background px-4 py-10 flex justify-center">
      <div className="w-full max-w-md space-y-4">
        <h1 className="font-heading text-2xl font-semibold">Welcome to BudgetFlow</h1>
        <p className="text-sm text-muted-foreground">This phone has no data yet. Restore your backup file to continue where you left off.</p>
        <RestoreCard description="Choose your BudgetFlow backup file (.json)." onRestored={onDone} />
        <Button variant="outline" className="w-full" onClick={async () => { await setMeta('started-empty', true); onDone(); }}>Start with no data</Button>
      </div>
    </div>
  );
}

function Gate({ children }) {
  const [stage, setStage] = useState('loading'); // loading | setpin | firstrun | locked | open
  const hiddenAt = useRef(null);

  const decide = useCallback(async (afterRestore = false) => {
    if (!hasPin()) return setStage('setpin');
    const empty = (await countAll()) === 0 && !(await getMeta('started-empty', false));
    setStage(empty && !afterRestore ? 'firstrun' : 'open');
  }, []);

  useEffect(() => {
    (async () => {
      if (!hasPin()) return setStage('setpin');
      setStage('locked');
    })();
  }, []);

  useEffect(() => {
    const lock = () => { if (hasPin()) setStage('locked'); };
    const onVis = () => {
      if (document.hidden) hiddenAt.current = Date.now();
      else if (hiddenAt.current && Date.now() - hiddenAt.current > AUTO_LOCK_MS) { hiddenAt.current = null; lock(); }
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('bf-lock', lock);
    return () => { document.removeEventListener('visibilitychange', onVis); window.removeEventListener('bf-lock', lock); };
  }, []);

  if (stage === 'loading') return null;
  if (stage === 'setpin') return <SetPinScreen onDone={() => decide()} />;
  if (stage === 'locked') return <LockScreen onUnlock={() => decide()} />;
  if (stage === 'firstrun') return <FirstRun onDone={() => decide(true)} />;
  return children;
}

function AppRoutes() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/transactions" element={<Transactions />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/setup" element={<Budgets />} />
          <Route path="/overdue" element={<OverdueTransactions />} />
          <Route path="/safety-net" element={<SafetyNet />} />
          <Route path="/daily-budget" element={<DailyBudgetHistory />} />
          <Route path="/my-data" element={<MyData />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
        </Route>
        <Route path="*" element={<PageNotFound />} />
      </Routes>
    </Suspense>
  );
}

function App() {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <Gate>
        <QueryClientProvider client={queryClientInstance}>
          <Router basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
            <ScrollToTop />
            <AppRoutes />
          </Router>
          <Toaster />
        </QueryClientProvider>
      </Gate>
    </ThemeProvider>
  )
}

export default App
