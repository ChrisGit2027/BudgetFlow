import React, { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Calculator } from 'lucide-react';
import MoneyCalculatorDialog from '@/components/MoneyCalculatorDialog';

function eur(n) {
  return '€' + (n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function AvailableMoneyCard({ amount }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Card
        onClick={() => setOpen(true)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setOpen(true);
          }
        }}
        aria-label="Open money calculator"
        className="h-full cursor-pointer select-none bg-[#3d4a2a] text-white transition-opacity hover:opacity-90"
      >
        <CardContent className="flex h-full flex-col justify-center gap-0.5 p-2.5">
          <div className="flex items-center justify-between gap-1.5">
            <div className="text-[10px] font-medium leading-tight text-white/90">Available Money</div>
            <div className="w-6 h-6 -mr-0.5 rounded-md flex items-center justify-center bg-white/15 text-white">
              <Calculator className="w-3 h-3" />
            </div>
          </div>
          <div className="text-base font-heading font-semibold leading-tight text-white truncate">{eur(amount)}</div>
          <p className="text-[9px] text-white/70 leading-tight">Tap to open calculator</p>
        </CardContent>
      </Card>
      <MoneyCalculatorDialog open={open} onOpenChange={setOpen} availableMoney={amount} />
    </>
  );
}