import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { FileDown } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { exportReportsPdf } from '@/lib/reportPdf';

const OPTIONS = [
  { key: 'monthly', title: 'Monthly Summary', description: 'Spent, income and savings for each month of the year.' },
  { key: 'weekly', title: 'Weekly Summary', description: 'The same totals, week by week, for the selected period.' },
];

export default function ExportReportDialog({
  open,
  onOpenChange,
  year,
  periodLabel,
  monthlyRows,
  monthlyTotal,
  weeklyRows,
  weeklyTotal,
  loading = false,
}) {
  const [include, setInclude] = useState({ monthly: true, weekly: true });

  // Every time the popup opens, both summaries start selected.
  useEffect(() => {
    if (open) setInclude({ monthly: true, weekly: true });
  }, [open]);

  const selected = OPTIONS.filter((o) => include[o.key]);
  const toggle = (key) => setInclude((prev) => ({ ...prev, [key]: !prev[key] }));

  const handleExport = () => {
    if (selected.length === 0) return;
    exportReportsPdf({
      year,
      periodLabel,
      monthlyRows,
      monthlyTotal,
      weeklyRows,
      weeklyTotal,
      include,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Export report</DialogTitle>
          <DialogDescription>
            Choose which summaries to include in the PDF for {periodLabel}.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2 py-1">
          {OPTIONS.map((o) => (
            <div
              key={o.key}
              role="button"
              tabIndex={0}
              onClick={() => toggle(o.key)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(o.key); } }}
              className="flex items-start gap-3 rounded-lg border border-border p-3 cursor-pointer select-none active:opacity-70"
            >
              <Checkbox
                checked={!!include[o.key]}
                onCheckedChange={() => toggle(o.key)}
                onClick={(e) => e.stopPropagation()}
                className="mt-0.5 pointer-events-none"
                tabIndex={-1}
                aria-label={o.title}
              />
              <div className="min-w-0">
                <p className="text-sm font-medium">{o.title}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{o.description}</p>
              </div>
            </div>
          ))}
        </div>

        {loading && (
          <p className="text-xs text-muted-foreground">Loading your figures…</p>
        )}

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleExport} disabled={loading || selected.length === 0}>
            <FileDown className="w-4 h-4 mr-1" />
            {selected.length === 2 ? 'Export both' : selected.length === 1 ? `Export ${selected[0].title.replace(' Summary', '').toLowerCase()}` : 'Export'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}