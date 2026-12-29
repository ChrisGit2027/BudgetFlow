import { jsPDF } from 'jspdf';

const eur = (n) => '€' + (n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Hands the finished PDF to the device. A plain download lands in the phone's
// Downloads folder; inside the editor's preview frame downloads are blocked, so
// a phone gets the native save sheet instead and the file still reaches the device.
export function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export function savePdfFile(blob, fileName) {
  const embedded = window.self !== window.top;
  const isMobile = /android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent || '');
  if (embedded && isMobile && typeof File !== 'undefined' && navigator.canShare) {
    const file = new File([blob], fileName, { type: 'application/pdf' });
    if (navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: fileName }).catch(() => downloadBlob(blob, fileName));
      return;
    }
  }
  downloadBlob(blob, fileName);
}

export function exportReportsPdf({
  year,
  periodLabel,
  monthlyRows = [],
  monthlyTotal = { spent: 0, income: 0, savings: 0, investments: 0 },
  weeklyRows = [],
  weeklyTotal = { spent: 0, income: 0, savings: 0, investments: 0 },
  include = { monthly: true, weekly: true },
}) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const left = 48;
  const right = pageW - 48;
  const colSpent = 290;
  const colIncome = 370;
  const colSavings = 450;
  const colInvestments = right;
  let y = 64;

  const ensureSpace = (needed) => {
    if (y + needed > pageH - 64) {
      doc.addPage();
      y = 64;
    }
  };

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(10);
  doc.text('BudgetFlow Reports', left, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(115);
  doc.text(periodLabel || `Year ${year}`, right, y - 10, { align: 'right' });
  doc.text(
    `Generated ${new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}`,
    right,
    y + 2,
    { align: 'right' }
  );

  y += 16;
  doc.setDrawColor(200);
  doc.line(left, y, right, y);
  y += 28;

  const section = (title, firstHeader, rows, total, emptyText) => {
    ensureSpace(100);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(10);
    doc.text(title, left, y);
    y += 18;

    doc.setFontSize(9);
    doc.setTextColor(115);
    doc.text(firstHeader, left, y);
    doc.text('Spent', colSpent, y, { align: 'right' });
    doc.text('Income', colIncome, y, { align: 'right' });
    doc.text('Savings', colSavings, y, { align: 'right' });
    doc.text('Investments', colInvestments, y, { align: 'right' });
    y += 6;
    doc.setDrawColor(200);
    doc.line(left, y, right, y);
    y += 14;

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(10);
    rows.forEach((r) => {
      ensureSpace(16);
      doc.text(String(r.label), left, y);
      doc.text(eur(r.spent), colSpent, y, { align: 'right' });
      doc.text(eur(r.income), colIncome, y, { align: 'right' });
      doc.text(eur(r.savings), colSavings, y, { align: 'right' });
      doc.text(eur(r.investments), colInvestments, y, { align: 'right' });
      y += 14;
    });

    if (rows.length === 0) {
      doc.setTextColor(115);
      doc.text(emptyText, left, y);
      y += 14;
    }

    ensureSpace(28);
    doc.setDrawColor(200);
    doc.line(left, y - 4, right, y - 4);
    y += 12;
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(10);
    doc.text('Total', left, y);
    doc.text(eur(total.spent), colSpent, y, { align: 'right' });
    doc.text(eur(total.income), colIncome, y, { align: 'right' });
    doc.text(eur(total.savings), colSavings, y, { align: 'right' });
    doc.text(eur(total.investments), colInvestments, y, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    y += 34;
  };

  if (include.monthly) {
    section('Monthly Summary', 'Month', monthlyRows, monthlyTotal, 'No transactions this year.');
  }
  if (include.weekly) {
    section(`Weekly Summary (${periodLabel || `Year ${year}`})`, 'Week', weeklyRows, weeklyTotal, 'No transactions in this period.');
  }

  // Footer on every page
  const pages = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pages; i += 1) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(140);
    doc.text('BudgetFlow', left, pageH - 28);
    doc.text(`Page ${i} of ${pages}`, right, pageH - 28, { align: 'right' });
  }

  const parts = [];
  if (include.monthly) parts.push('monthly');
  if (include.weekly) parts.push('weekly');
  savePdfFile(doc.output('blob'), `budgetflow-${parts.join('-')}-${year}.pdf`);
}