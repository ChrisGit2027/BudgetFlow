import React from 'react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';

const eur = (n) => '€' + (n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Sized to fit a phone screen: five columns (label plus four amounts) with no side scrolling.
const headCls = 'h-5 px-0.5 text-[9px] font-medium uppercase tracking-tight text-muted-foreground';
const cellCls = 'px-0.5 py-[3px] text-[9px] whitespace-nowrap tabular-nums';
const labelCls = 'px-0.5 py-[3px] text-[10px] whitespace-nowrap font-medium text-slate-700';

export default function SummaryTable({ firstHeader, rows, total, emptyText }) {
  return (
    <Table className="text-[9px]">
      <TableHeader>
        <TableRow className="border-b">
          <TableHead className={cn(headCls, 'text-left')}>{firstHeader}</TableHead>
          <TableHead className={cn(headCls, 'text-right')}>Spent</TableHead>
          <TableHead className={cn(headCls, 'text-right')}>Income</TableHead>
          <TableHead className={cn(headCls, 'text-right')}>Savings</TableHead>
          <TableHead className={cn(headCls, 'text-right')}>Invest.</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r) => (
          <TableRow key={r.key} className="odd:bg-muted/30">
            <TableCell className={labelCls}>{r.label}</TableCell>
            <TableCell className={cn(cellCls, 'text-right text-rose-600')}>{eur(r.spent)}</TableCell>
            <TableCell className={cn(cellCls, 'text-right text-emerald-600')}>{eur(r.income)}</TableCell>
            <TableCell className={cn(cellCls, 'text-right text-orange-500')}>{eur(r.savings)}</TableCell>
            <TableCell className={cn(cellCls, 'text-right text-indigo-600')}>{eur(r.investments)}</TableCell>
          </TableRow>
        ))}
        {rows.length === 0 && (
          <TableRow>
            <TableCell colSpan={5} className="px-0.5 py-4 text-center text-[10px] text-muted-foreground">{emptyText}</TableCell>
          </TableRow>
        )}
        <TableRow className="border-t-2 border-border bg-muted/50 font-semibold">
          <TableCell className={cn(labelCls, 'text-slate-900')}>Total</TableCell>
          <TableCell className={cn(cellCls, 'text-right text-rose-700')}>{eur(total.spent)}</TableCell>
          <TableCell className={cn(cellCls, 'text-right text-emerald-700')}>{eur(total.income)}</TableCell>
          <TableCell className={cn(cellCls, 'text-right text-orange-600')}>{eur(total.savings)}</TableCell>
          <TableCell className={cn(cellCls, 'text-right text-indigo-700')}>{eur(total.investments)}</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  );
}