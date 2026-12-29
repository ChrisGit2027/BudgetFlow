import React from 'react';
import { AlertTriangle, CalendarDays, RefreshCw } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

function eur(n) {
  const value = Math.abs(Number(n) || 0);
  const sign = (Number(n) || 0) < 0 ? '-' : '';
  return sign + '€' + value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function DailyVariableBudgetCard({ budget, spent, balance, daysLeft, onRecalculate, recalculating, onOpenHistory }) {
  const negative = balance < 0;
  return (
    <Card
      role={negative ? 'alert' : undefined}
      onClick={onOpenHistory}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenHistory?.();
        }
      }}
      tabIndex={0}
      className={`cursor-pointer select-none active:opacity-90 ${negative ? 'bg-rose-600 border-rose-600 text-white' : 'bg-[#3f4d46] border-[#3f4d46] text-white'}`}
    >
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-1 space-y-0 p-4 pb-2">
        <CardTitle className="text-xs font-medium text-white/80">
          {negative ? "Over today's budget" : 'Daily spending budget'}
        </CardTitle>
        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            size="sm"
            variant="ghost"
            onClick={(e) => { e.stopPropagation(); onRecalculate(); }}
            disabled={recalculating}
            className="h-7 px-2 text-[11px] font-medium text-white hover:bg-white/15 hover:text-white"
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-1 ${recalculating ? 'animate-spin' : ''}`} />
            Recalculate
          </Button>
          <div className="w-7 h-7 shrink-0 rounded-md flex items-center justify-center bg-white/15 text-white">
            {negative ? <AlertTriangle className="w-4 h-4" /> : <CalendarDays className="w-4 h-4" />}
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-4 pt-0">
        <div className="text-2xl font-heading font-semibold text-white">{eur(balance)}</div>
        <p className={`text-[11px] mt-1 leading-tight ${negative ? 'text-white' : 'text-white/70'}`}>
          {negative
            ? `You've gone ${eur(balance)} past today's ${eur(budget)} budget.`
            : `${eur(budget)} today's budget − ${eur(spent)} spent`}
        </p>
        <p className={`text-[10px] mt-1 ${negative ? 'text-white/80' : 'text-white/50'}`}>
          {daysLeft} {daysLeft === 1 ? 'day' : 'days'} left in the month
        </p>
      </CardContent>
    </Card>
  );
}