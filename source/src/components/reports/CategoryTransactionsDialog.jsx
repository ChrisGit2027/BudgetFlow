import React from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

function eur(n) {
  return '€' + (n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fullDate(date) {
  if (!date) return '';
  return new Date(date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

// Lists the transactions behind one slice of the Spending by Category chart.
export default function CategoryTransactionsDialog({ open, onOpenChange, title, txs = [], total = 0 }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base pr-6">{title || 'Transactions'}</DialogTitle>
          <DialogDescription>
            {txs.length} {txs.length === 1 ? 'transaction' : 'transactions'} · {eur(total)}
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[60vh] overflow-y-auto -mx-6 px-6 divide-y divide-border">
          {txs.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">No transactions in this category.</p>
          ) : (
            txs.map((t) => (
              <div key={t.id} className="flex items-center gap-2 py-2">
                <span className="text-[11px] text-muted-foreground w-20 shrink-0">{fullDate(t.date)}</span>
                <span className="text-[12px] text-foreground truncate flex-1">
                  {t.description || t.subcategory || t.category || 'Transaction'}
                </span>
                <span className="text-[12px] font-medium tabular-nums whitespace-nowrap">{eur(t.amount)}</span>
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}