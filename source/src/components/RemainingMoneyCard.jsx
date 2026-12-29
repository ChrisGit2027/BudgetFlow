import React from 'react';
import { Wallet } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

function eur(n) {
  const value = Math.abs(Number(n) || 0);
  const sign = (Number(n) || 0) < 0 ? '-' : '';
  return sign + '€' + value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function RemainingMoneyCard({ remaining, budget, daysLeft }) {
  return (
    <Card className="h-full bg-[#3f4d46] border-[#3f4d46] text-white">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3 pb-1">
        <CardTitle className="text-[13px] font-medium leading-tight text-white/80">Remaining Money for Day-to-day Spending</CardTitle>
        <div className="w-6 h-6 shrink-0 rounded-md flex items-center justify-center bg-white/15 text-white">
          <Wallet className="w-3.5 h-3.5" />
        </div>
      </CardHeader>
      <CardContent className="p-3 pt-0">
        <div className="text-[23px] font-heading font-semibold text-white">{eur(remaining)}</div>
        <p className="text-[12px] text-white/60 mt-0.5 leading-tight">
          {eur(budget)} × {daysLeft} {daysLeft === 1 ? 'day' : 'days'} left
        </p>
      </CardContent>
    </Card>
  );
}