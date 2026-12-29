import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, Home as HomeIcon, UserRound, Settings as SettingsIcon } from 'lucide-react';
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';

const items = [
  { to: '/dashboard', label: 'Home', icon: HomeIcon },
  { to: '/my-data', label: 'My data', icon: UserRound },
  { to: '/settings', label: 'Settings', icon: SettingsIcon },
];

export default function SideMenu() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          type="button"
          aria-label="Open menu"
          className="md:hidden inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-background text-foreground"
        >
          <Menu className="w-5 h-5" />
        </button>
      </SheetTrigger>
      <SheetContent side="left" className="bg-[#0f3d2e] text-white border-r-0 p-0 w-64">
        <SheetTitle className="sr-only">Menu</SheetTitle>
        <div className="px-5 py-5 text-lg font-semibold text-white">BudgetFlow</div>
        <nav className="flex flex-col gap-1 px-3">
          {items.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setOpen(false)}
                className={cn(
                  'flex items-center gap-3 px-3 py-2.5 rounded-md text-sm text-white transition-colors',
                  active ? 'bg-white/15 font-semibold' : 'font-medium hover:bg-white/10'
                )}
              >
                <Icon className="w-4 h-4 text-white" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </SheetContent>
    </Sheet>
  );
}