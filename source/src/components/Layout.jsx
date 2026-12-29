import React from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { PeriodProvider, usePeriod } from '@/lib/periodContext';
import { LayoutDashboard, ArrowLeftRight, BarChart3, Wallet, PiggyBank, ChevronLeft, ChevronRight, UserRound } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { usePrefetch } from '@/lib/usePrefetch';
import SideMenu from '@/components/SideMenu';
import { useQueryClient } from '@tanstack/react-query';
import BackupBanner from '@/components/BackupBanner';

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const YEARS = [2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034, 2035, 2036, 2037, 2038, 2039, 2040, 2041, 2042, 2043, 2044, 2045];

const nav = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, tabClass: 'bg-[#e9d8c3] text-[#6b4f2f]' },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight, tabClass: 'bg-[#d8efd9] text-[#2f6b3a]' },
  { to: '/reports', label: 'Reports', icon: BarChart3, tabClass: 'bg-[#e3ddf7] text-[#4b3a86]' },
  { to: '/setup', label: 'Setup', icon: Wallet, tabClass: 'bg-[#fbf3c4] text-[#7a6516]' },
];

function Prefetcher() {
  const { month, year } = usePeriod();
  usePrefetch(month, year);
  return null;
}

function PeriodSelector() {
  const { month, setMonth, year, setYear } = usePeriod();
  const qc = useQueryClient();
  const now = new Date();
  const isCurrentMonth = month === now.getMonth() + 1 && year === now.getFullYear();
  const isAllYear = month === 0;

  // Reloads the data on screen so the newly selected period shows its own figures.
  const refresh = () => qc.invalidateQueries();

  const goToCurrentMonth = () => {
    setMonth(now.getMonth() + 1);
    setYear(now.getFullYear());
    refresh();
  };

  const stepMonth = (dir) => {
    // From "All Year", step into the year's last or first month.
    if (month === 0) {
      setMonth(dir < 0 ? 12 : 1);
      setYear(year + dir);
    } else if (dir < 0 && month === 1) {
      setMonth(12);
      setYear(year - 1);
    } else if (dir > 0 && month === 12) {
      setMonth(1);
      setYear(year + 1);
    } else {
      setMonth(month + dir);
    }
    refresh();
  };

  return (
    <div className="flex flex-col gap-1.5 w-full sm:w-auto">
      <div className="flex items-center gap-2">
        <Select value={String(month)} onValueChange={(v) => setMonth(Number(v))}>
          <SelectTrigger className="h-7 flex-1 sm:flex-none sm:w-[130px] text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            {MONTHS.map((m, i) => <SelectItem key={i} value={String(i + 1)}>{m}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select
          value={String(year)}
          onValueChange={(v) => {
            setYear(Number(v));
            // A newly selected year starts at January (the ALL view stays as it is).
            if (month !== 0) setMonth(1);
            refresh();
          }}
        >
          <SelectTrigger className="h-7 w-[72px] sm:w-[90px] text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            {YEARS.map((y) => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="grid grid-cols-4 gap-1">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => stepMonth(-1)}
          aria-label="Previous Month"
          className="h-6 px-1 text-[9px] whitespace-nowrap gap-0.5 [&_svg]:size-3 border-blue-200 bg-blue-100 text-blue-900 hover:bg-blue-200 hover:text-blue-950"
        >
          <ChevronLeft />
          Previous
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={goToCurrentMonth}
          className={cn(
            'h-6 px-1 text-[9px] whitespace-nowrap border-blue-200 bg-blue-100 text-blue-900 hover:bg-blue-200 hover:text-blue-950',
            isCurrentMonth && 'opacity-70'
          )}
        >
          Current
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => stepMonth(1)}
          aria-label="Next Month"
          className="h-6 px-1 text-[9px] whitespace-nowrap gap-0.5 [&_svg]:size-3 border-blue-200 bg-blue-100 text-blue-900 hover:bg-blue-200 hover:text-blue-950"
        >
          Next
          <ChevronRight />
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => { setMonth(0); refresh(); }}
          className={cn(
            'h-6 px-1 text-[9px] whitespace-nowrap border-blue-200 bg-blue-100 text-blue-900 hover:bg-blue-200 hover:text-blue-950',
            isAllYear && 'opacity-70',
            'font-bold'
          )}
        >
          ALL
        </Button>
      </div>
    </div>
  );
}

function Sidebar() {
  const { pathname } = useLocation();
  return (
    <aside className="hidden md:flex w-60 shrink-0 border-r border-border bg-sidebar flex-col">
      <div className="px-6 py-6 flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-lg bg-primary text-primary-foreground flex items-center justify-center">
          <PiggyBank className="w-5 h-5" />
        </div>
        <div>
          <div className="font-heading font-semibold text-lg leading-none">BudgetFlow</div>
          <div className="text-xs text-muted-foreground mt-1">Finance Tracker</div>
        </div>
      </div>
      <nav className="px-3 flex flex-col gap-1 mt-2 select-none">
        {nav.map((item) => {
          const active = pathname === item.to;
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              className={cn(
                'flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors',
                active
                  ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                  : 'text-sidebar-foreground hover:bg-sidebar-accent/60'
              )}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto px-3 pb-4">
        <Link
          to="/my-data"
          className={cn(
            'flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors',
            pathname === '/my-data'
              ? 'bg-sidebar-accent text-sidebar-accent-foreground'
              : 'text-sidebar-foreground hover:bg-sidebar-accent/60'
          )}
        >
          <UserRound className="w-4 h-4" />
          My data
        </Link>
      </div>
    </aside>
  );
}

function BottomNav() {
  const { pathname } = useLocation();
  return (
    <nav
      className="md:hidden fixed bottom-0 inset-x-0 z-50 border-t border-border bg-background/95 backdrop-blur flex items-stretch select-none"
    >
      {nav.map((item) => {
        const active = pathname === item.to;
        const Icon = item.icon;
        return (
          <Link
            key={item.to}
            to={item.to}
            className={cn(
              'flex-1 flex flex-col items-center justify-center gap-1 py-2 min-h-[56px] text-[11px] transition-colors',
              item.tabClass,
              active ? 'font-semibold' : 'font-medium opacity-80'
            )}
          >
            <Icon className="w-5 h-5" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export default function Layout() {
  return (
    <PeriodProvider>
      <Prefetcher />
      <div className="flex min-h-screen bg-background">
        <Sidebar />
        <div className="flex-1 flex flex-col min-w-0">
          <header
            className="min-h-16 border-b border-border flex flex-wrap items-center justify-between gap-2 px-4 py-1 md:h-16 md:py-0 md:px-8 bg-background/80 backdrop-blur sticky top-0 z-10"
          >
            <div className="flex items-center gap-2 min-w-0">
              <SideMenu />
              <h1 className="font-heading text-lg font-semibold truncate">Monthly Overview</h1>
            </div>
            <div className="flex items-center gap-2">
              <PeriodSelector />
              <Button
                asChild
                variant="outline"
                size="icon"
                className="h-7 w-7 shrink-0"
                aria-label="My data"
                title="My data"
              >
                <Link to="/my-data"><UserRound className="w-4 h-4" /></Link>
              </Button>
            </div>
          </header>
          <BackupBanner />
          <main className="flex-1 p-4 md:p-8 overflow-auto pb-24 md:pb-8">
            <Outlet />
          </main>
        </div>
        <BottomNav />
      </div>
    </PeriodProvider>
  );
}