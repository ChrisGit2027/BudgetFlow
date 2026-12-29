import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { FileDown, FileSpreadsheet } from 'lucide-react';
import {
  buildReportRows,
  eur,
  fieldText,
  filterReportTxs,
  reportCount,
  reportFields,
  reportRangeLabel,
  reportTotal,
} from '@/lib/customReport';
import { exportCustomReportExcel, exportCustomReportPdf } from '@/lib/customReportExport';

// Runs a saved custom report over its date range, showing only its own columns,
// and offers the exports.
export default function CustomReportResultsDialog({ report, open, onOpenChange }) {
  const rangeLabel = reportRangeLabel(report || {});
  const fields = reportFields(report || {});

  const { data: txs = [], isLoading } = useQuery({
    queryKey: ['custom-report-txs', report?.id, report?.date_from, report?.date_to],
    queryFn: async () => {
      const page = await base44.entities.Transaction.filter(
        { date: { $gte: report.date_from, $lte: report.date_to } },
        { sort: '-date', limit: 1000 }
      );
      return page.items;
    },
    enabled: !!open && !!report?.date_from && !!report?.date_to,
  });

  const rows = useMemo(
    () => buildReportRows(filterReportTxs(txs, report || {}), report?.group_by || 'month'),
    [txs, report]
  );
  const total = reportTotal(rows);
  const count = reportCount(rows);
  const groupHeader = report?.group_by === 'category' ? 'Category' : 'Month';

  const exportArgs = { report: report || {}, rows, total, count, rangeLabel };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base pr-6">{report?.name || 'Custom report'}</DialogTitle>
          <DialogDescription>
            {rangeLabel} · grouped by {groupHeader.toLowerCase()}
            {report?.card_types?.length ? ` · ${report.card_types.join(', ')}` : ''}
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Loading…</p>
        ) : rows.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No transactions match this report.</p>
        ) : (
          <>
            <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
              <span className="text-xs text-muted-foreground">{count} transactions</span>
              <span className="text-sm font-semibold tabular-nums">{eur(total)}</span>
            </div>

            <div className="max-h-[45vh] overflow-auto -mx-6 px-6">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-[11px] text-muted-foreground">
                    {fields.map((f) => (
                      <th
                        key={f.key}
                        className={f.key === 'group' ? 'py-1 text-left font-normal' : 'py-1 pl-3 text-right font-normal whitespace-nowrap'}
                      >
                        {f.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((r) => (
                    <tr key={r.key}>
                      {fields.map((f) => (
                        <td
                          key={f.key}
                          className={
                            f.key === 'group'
                              ? 'py-2 pr-2 text-left'
                              : 'py-2 pl-3 text-right whitespace-nowrap tabular-nums font-medium'
                          }
                        >
                          {f.key === 'group' ? (
                            <span className="block max-w-[130px] truncate">{fieldText(f, r, total)}</span>
                          ) : (
                            fieldText(f, r, total)
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        <DialogFooter className="gap-2">
          <Button
            variant="outline"
            onClick={() => exportCustomReportPdf(exportArgs)}
            disabled={isLoading || rows.length === 0}
          >
            <FileDown className="w-4 h-4 mr-1" />PDF
          </Button>
          <Button
            onClick={() => exportCustomReportExcel(exportArgs)}
            disabled={isLoading || rows.length === 0}
          >
            <FileSpreadsheet className="w-4 h-4 mr-1" />Excel
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}