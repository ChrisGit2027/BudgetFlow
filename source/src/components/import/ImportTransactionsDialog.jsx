import React, { useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Upload, FileSpreadsheet, CheckCircle2 } from 'lucide-react';
import { invalidateTransactionQueries } from '@/lib/refreshTransactions';
import { parseCsv, mapTransactions } from '@/lib/csvImport';

const MAIN_TYPES = [
  { value: 'EXPENSES', label: 'Expenses' },
  { value: 'INCOME', label: 'Income' },
  { value: 'SAVINGS', label: 'Savings' },
  { value: 'INVESTMENTS', label: 'Investments' },
];

export default function ImportTransactionsDialog({ open, onOpenChange }) {
  const qc = useQueryClient();
  const [fileName, setFileName] = useState('');
  const [rows, setRows] = useState(null);
  const [defaultMainType, setDefaultMainType] = useState('EXPENSES');
  const [replace, setReplace] = useState(true);
  const [existing, setExisting] = useState(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setFileName('');
    setRows(null);
    setDefaultMainType('EXPENSES');
    setReplace(true);
    setResult(null);
    setError('');
    base44.entities.Transaction.count({}).then(setExisting).catch(() => setExisting(null));
  }, [open]);

  const mapped = useMemo(() => (rows ? mapTransactions(rows, { defaultMainType }) : null), [rows, defaultMainType]);

  async function handleFile(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    setError('');
    setResult(null);
    setFileName(file.name);
    const text = await file.text();
    setRows(parseCsv(text));
  }

  async function handleImport() {
    if (!mapped || mapped.transactions.length === 0) return;
    setBusy(true);
    setError('');
    try {
      if (replace) await base44.entities.Transaction.deleteMany({});
      for (let i = 0; i < mapped.transactions.length; i += 500) {
        await base44.entities.Transaction.bulkCreate(mapped.transactions.slice(i, i + 500));
      }
      invalidateTransactionQueries(qc);
      setResult({ imported: mapped.transactions.length, skipped: mapped.skipped });
      setRows(null);
      setExisting(0);
    } catch (e) {
      setError(e.message || 'The import could not be completed.');
    } finally {
      setBusy(false);
    }
  }

  const ready = mapped && !mapped.error && mapped.transactions.length > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Import transactions</DialogTitle>
          <DialogDescription>
            Upload a CSV export of your history. Columns are matched by name, so Date, Amount, Description,
            Main Type, Category and Subcategory are picked up wherever they sit.
          </DialogDescription>
        </DialogHeader>

        {result ? (
          <div className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-medium text-emerald-900">{result.imported} transactions imported.</p>
              {result.skipped > 0 && (
                <p className="text-emerald-800 mt-1">{result.skipped} rows skipped: no readable date or amount.</p>
              )}
            </div>
          </div>
        ) : (
          <>
            <label className="flex items-center gap-3 rounded-lg border border-dashed border-border p-4 cursor-pointer select-none active:opacity-70">
              <FileSpreadsheet className="w-5 h-5 text-muted-foreground shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-medium">{fileName || 'Choose a CSV file'}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  In Google Sheets: File → Download → Comma-separated values.
                </p>
              </div>
              <input type="file" accept=".csv,.tsv,.txt,text/csv" className="hidden" onChange={handleFile} />
            </label>

            {mapped && mapped.error && (
              <p className="text-sm text-rose-600">{mapped.error}</p>
            )}

            {ready && (
              <div className="space-y-3">
                <p className="text-sm">
                  <span className="font-medium">{mapped.transactions.length}</span> transactions ready
                  {mapped.skipped > 0 && <span className="text-muted-foreground"> · {mapped.skipped} rows skipped</span>}
                </p>

                {!mapped.hasMainType && (
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm">Main type for these rows</span>
                    <Select value={defaultMainType} onValueChange={setDefaultMainType}>
                      <SelectTrigger className="w-[150px]"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {MAIN_TYPES.map((t) => (
                          <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setReplace((v) => !v)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setReplace((v) => !v); } }}
                  className="flex items-start gap-3 rounded-lg border border-border p-3 cursor-pointer select-none active:opacity-70"
                >
                  <Checkbox checked={replace} className="mt-0.5 pointer-events-none" tabIndex={-1} aria-label="Replace existing transactions" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium">Replace existing transactions</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {existing == null
                        ? 'Deletes the transactions already saved before importing.'
                        : `Deletes the ${existing} transactions already saved before importing.`}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {error && <p className="text-sm text-rose-600">{error}</p>}
          </>
        )}

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {result ? 'Close' : 'Cancel'}
          </Button>
          {!result && (
            <Button onClick={handleImport} disabled={!ready || busy}>
              <Upload className="w-4 h-4 mr-1" />
              {busy ? 'Importing…' : ready ? `Import ${mapped.transactions.length}` : 'Import'}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}