import React from 'react';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Wallet, Eye, EyeOff } from 'lucide-react';

function eur(n) {
  return '€' + (n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// Compact Start of Month Capital card: shows the amount, and tapping it reveals the input.
export default function StartCapitalCard({ amount, display, onChange, onFocus, onBlur, disabled, placeholder, open, onToggle }) {
  return (
    <Card className="bg-green-50 h-full">
      <div className="flex h-full flex-col justify-center gap-0.5 p-2.5">
        <div className="flex items-center justify-between gap-1.5">
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={open}
            title="Start of Month Capital"
            className="min-w-0 truncate text-left text-[10px] font-medium leading-tight text-slate-700 select-none"
          >
            Start Capital
          </button>
          <button
            type="button"
            onClick={onToggle}
            aria-label={open ? 'Hide capital input' : 'Edit start of month capital'}
            className="shrink-0 w-5 h-5 -mr-0.5 rounded-md flex items-center justify-center bg-green-200 text-green-800 active:opacity-70"
          >
            <Wallet className="w-3 h-3" />
          </button>
        </div>
        {open ? (
          <div className="relative">
            <span className="pointer-events-none absolute left-1 top-1/2 -translate-y-1/2 text-sm font-heading font-semibold text-foreground">€</span>
            <Input
              type="text"
              inputMode="decimal"
              value={display}
              onChange={onChange}
              onFocus={onFocus}
              onBlur={onBlur}
              placeholder={placeholder}
              disabled={disabled}
              aria-label="Total Capital in Euros"
              className="h-8 px-1 pl-5 text-sm font-heading font-semibold"
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={onToggle}
            className="truncate text-left text-base font-heading font-semibold leading-tight text-foreground select-none"
          >
            {eur(amount)}
          </button>
        )}
        <p className="flex items-center gap-1 text-[9px] text-slate-700 leading-tight">
          {open ? <EyeOff className="w-2.5 h-2.5 shrink-0" /> : <Eye className="w-2.5 h-2.5 shrink-0" />}
          <span className="truncate">{open ? 'Editing' : 'Tap to edit'}</span>
        </p>
      </div>
    </Card>
  );
}