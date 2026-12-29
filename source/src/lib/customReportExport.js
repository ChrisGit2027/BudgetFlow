import { jsPDF } from 'jspdf';
import { downloadBlob, savePdfFile } from '@/lib/reportPdf';
import { fieldRaw, fieldRawTotal, fieldText, fieldTotalText, reportFields } from '@/lib/customReport';

const slug = (s) =>
  String(s || 'report').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'report';

const truncate = (text, max) => (String(text).length > max ? `${String(text).slice(0, max - 1)}…` : String(text));

export function exportCustomReportPdf({ report, rows, total, count, rangeLabel }) {
  const fields = reportFields(report);
  const rest = fields.slice(1);

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const left = 48;
  const right = pageW - 48;
  // Value columns sit right-aligned, spread out from the label column.
  const positions = rest.map((_, i) => right - (rest.length - 1 - i) * 90);
  let y = 64;

  const ensureSpace = (needed) => {
    if (y + needed > pageH - 64) {
      doc.addPage();
      y = 64;
    }
  };

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(10);
  doc.text('BudgetFlow', left, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(115);
  doc.text('Custom report', right, y - 10, { align: 'right' });
  doc.text(
    `Generated ${new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}`,
    right,
    y + 2,
    { align: 'right' }
  );

  y += 16;
  doc.setDrawColor(200);
  doc.line(left, y, right, y);
  y += 26;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(10);
  doc.text(report.name || 'Custom report', left, y);
  y += 16;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(115);
  doc.text(
    `${rangeLabel} · ${count} transactions · grouped by ${report.group_by === 'category' ? 'category' : 'month'}`,
    left,
    y
  );
  y += 22;

  doc.text(truncate(fields[0].label, 30), left, y);
  rest.forEach((f, i) => doc.text(String(f.label), positions[i], y, { align: 'right' }));
  y += 6;
  doc.setDrawColor(200);
  doc.line(left, y, right, y);
  y += 14;

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(10);
  rows.forEach((r) => {
    ensureSpace(16);
    doc.text(truncate(fieldText(fields[0], r, total), 42), left, y);
    rest.forEach((f, i) => doc.text(fieldText(f, r, total), positions[i], y, { align: 'right' }));
    y += 14;
  });

  if (rows.length === 0) {
    doc.setTextColor(115);
    doc.text('No transactions match this report.', left, y);
    y += 14;
  }

  ensureSpace(28);
  doc.setDrawColor(200);
  doc.line(left, y - 4, right, y - 4);
  y += 12;
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(10);
  doc.text(truncate(fieldTotalText(fields[0], total, count, rows), 30), left, y);
  rest.forEach((f, i) => doc.text(fieldTotalText(f, total, count, rows), positions[i], y, { align: 'right' }));
  doc.setFont('helvetica', 'normal');

  const pages = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pages; i += 1) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(140);
    doc.text('BudgetFlow', left, pageH - 28);
    doc.text(`Page ${i} of ${pages}`, right, pageH - 28, { align: 'right' });
  }

  savePdfFile(doc.output('blob'), `budgetflow-${slug(report.name)}.pdf`);
}

// A spreadsheet file Excel opens directly, built without an extra library.
export function exportCustomReportExcel({ report, rows, total, count, rangeLabel }) {
  const fields = reportFields(report);
  const cell = (value) => `"${String(value == null ? '' : value).replace(/"/g, '""')}"`;

  const lines = [
    [cell(report.name || 'Custom report')],
    [cell(rangeLabel), cell(`${count} transactions`), cell(`Grouped by ${report.group_by === 'category' ? 'category' : 'month'}`)],
    [],
    fields.map((f) => cell(f.label)),
    ...rows.map((r) => fields.map((f) => cell(fieldRaw(f, r, total)))),
    fields.map((f) => cell(fieldRawTotal(f, total, count, rows))),
  ];

  const csv = lines.map((l) => l.join(',')).join('\r\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  downloadBlob(blob, `budgetflow-${slug(report.name)}.csv`);
}