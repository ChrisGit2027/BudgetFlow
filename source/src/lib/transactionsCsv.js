// Exports transactions to a CSV file whose column names match what the importer reads,
// so an exported file can be imported back as is.
import { downloadBlob } from '@/lib/reportPdf';

const HEADER = ['Date', 'Main Type', 'Category', 'Subcategory', 'Description', 'Amount', 'Status'];

function cell(value) {
  const s = value == null ? '' : String(value);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function exportTransactionsCsv(rows, periodLabel) {
  const lines = [HEADER.join(',')];
  for (const t of rows) {
    lines.push(
      [
        t.date || '',
        t.main_type || '',
        t.category || '',
        t.subcategory || '',
        t.description || '',
        Number(t.amount || 0).toFixed(2),
        t.status || 'completed',
      ]
        .map(cell)
        .join(',')
    );
  }
  const csv = lines.join('\r\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const slug = String(periodLabel || 'transactions').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  downloadBlob(blob, `budgetflow-transactions-${slug}.csv`);
}