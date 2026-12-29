// Turns a spreadsheet export (CSV, semicolon or tab separated) into Transaction records.
// Column names are matched by header, so any column order works.

const MONTH_NAMES = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const MONTH_SHORT = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

const HEADER_ALIASES = {
  date: ['date', 'transaction date', 'day', 'value date'],
  amount: ['amount', 'value', 'total', 'price', 'sum'],
  description: ['description', 'note', 'notes', 'details', 'merchant', 'memo'],
  main_type: ['main type', 'maintype', 'type', 'master category', 'main category', 'group'],
  category: ['category', 'cat'],
  subcategory: ['subcategory', 'sub category'],
  month: ['month'],
  year: ['year'],
  status: ['status', 'state'],
  is_credit_card: ['credit card', 'is credit card', 'card'],
  credit_card_type: ['credit card type', 'card type'],
  wolt_order: ['wolt', 'wolt order'],
};

const INVESTMENT_SUBS = new Set(['MEGA EQUITY', 'CRYPTO']);

function normalizeHeader(h) {
  return String(h || '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cell(row, index) {
  if (index == null) return '';
  const v = row[index];
  return v == null ? '' : String(v).trim();
}

function monthFromName(name) {
  const n = String(name || '').toLowerCase().trim().slice(0, 3);
  if (!n) return null;
  const full = MONTH_NAMES.findIndex((m) => m.startsWith(n));
  if (full !== -1) return full + 1;
  const short = MONTH_SHORT.indexOf(n);
  return short !== -1 ? short + 1 : null;
}

function parseMonth(value) {
  const s = String(value || '').trim();
  if (!s) return null;
  const n = parseInt(s, 10);
  if (!isNaN(n) && n >= 1 && n <= 12) return n;
  return monthFromName(s);
}

function buildDate(year, month, day) {
  if (!year || !month || !day) return null;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return {
    iso: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    month,
    year,
  };
}

function parseDateValue(value) {
  const s = String(value || '').trim();
  if (!s) return null;

  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return buildDate(+m[1], +m[2], +m[3]);

  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (m) {
    let year = +m[3];
    if (year < 100) year += 2000;
    return buildDate(year, +m[2], +m[1]);
  }

  m = s.match(/^([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})$/);
  if (m) {
    const month = monthFromName(m[1]);
    if (month) return buildDate(+m[3], month, +m[2]);
  }

  m = s.match(/^(\d{1,2})\s+([A-Za-z]+),?\s+(\d{4})$/);
  if (m) {
    const month = monthFromName(m[2]);
    if (month) return buildDate(+m[3], month, +m[1]);
  }

  const t = Date.parse(s);
  if (!isNaN(t)) {
    const d = new Date(t);
    return buildDate(d.getFullYear(), d.getMonth() + 1, d.getDate());
  }
  return null;
}

function parseAmount(value) {
  if (value == null) return null;
  if (typeof value === 'number') return isFinite(value) ? Math.abs(value) : null;

  let s = String(value).replace(/[€$£\s]/g, '').replace(/[()]/g, '');
  if (!s) return null;

  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  if (lastComma !== -1 && lastDot !== -1) {
    s = lastComma > lastDot
      ? s.replace(/\./g, '').replace(',', '.')
      : s.replace(/,/g, '');
  } else if (lastComma !== -1) {
    // "1,234" is a thousands separator, "12,50" is a decimal comma.
    s = /,\d{3}$/.test(s) && s.length > 4 ? s.replace(/,/g, '') : s.replace(',', '.');
  }

  const n = parseFloat(s);
  return isNaN(n) ? null : Math.abs(n);
}

function truthy(value) {
  const s = String(value == null ? '' : value).trim().toLowerCase();
  if (!s) return false;
  return !['no', 'false', '0', 'n', '-'].includes(s);
}

function mapMainType(raw, subcategory) {
  const u = String(raw || '').trim().toUpperCase().replace(/\s+/g, ' ');
  if (u === 'SAVINGS/INVESTMENTS' || u === 'SAVINGS / INVESTMENTS') {
    return INVESTMENT_SUBS.has(String(subcategory || '').trim().toUpperCase()) ? 'INVESTMENTS' : 'SAVINGS';
  }
  return u;
}

// Splits the file into rows, honouring quoted fields and whichever separator the file uses.
export function parseCsv(text) {
  const clean = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const firstLine = clean.split('\n')[0] || '';
  const candidates = ['\t', ';', ','];
  let delimiter = ',';
  let best = -1;
  for (const d of candidates) {
    const count = (firstLine.match(new RegExp(`\\${d}`, 'g')) || []).length;
    if (count > best) {
      best = count;
      delimiter = d;
    }
  }

  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    if (quoted) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((c) => String(c).trim() !== ''));
}

export function mapTransactions(rows, { defaultMainType = 'EXPENSES' } = {}) {
  if (!rows || rows.length === 0) {
    return { transactions: [], skipped: 0, error: 'That file looks empty.' };
  }

  const header = rows[0].map(normalizeHeader);
  const index = {};
  for (const [key, aliases] of Object.entries(HEADER_ALIASES)) {
    const found = header.findIndex((h) => aliases.includes(h));
    if (found !== -1) index[key] = found;
  }

  if (index.date == null || index.amount == null) {
    return { transactions: [], skipped: 0, error: 'The first row needs a Date column and an Amount column.' };
  }

  const hasMainType = index.main_type != null;
  const transactions = [];
  let skipped = 0;

  for (const r of rows.slice(1)) {
    const date = parseDateValue(cell(r, index.date));
    const amount = parseAmount(cell(r, index.amount));
    if (!date || amount == null) {
      skipped += 1;
      continue;
    }

    const subcategory = cell(r, index.subcategory);
    const rawMain = cell(r, index.main_type);
    const cardType = cell(r, index.credit_card_type);

    transactions.push({
      date: date.iso,
      amount,
      main_type: rawMain ? mapMainType(rawMain, subcategory) : defaultMainType,
      category: cell(r, index.category),
      subcategory,
      description: cell(r, index.description),
      month: parseMonth(cell(r, index.month)) || date.month,
      year: parseInt(cell(r, index.year), 10) || date.year,
      status: /upcoming|pending|planned|unpaid/i.test(cell(r, index.status)) ? 'upcoming' : 'completed',
      is_credit_card: truthy(cell(r, index.is_credit_card)),
      ...(cardType ? { credit_card_type: cardType } : {}),
      ...(truthy(cell(r, index.wolt_order)) ? { wolt_order: true } : {}),
    });
  }

  return { transactions, skipped, hasMainType };
}