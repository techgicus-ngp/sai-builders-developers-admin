// src/utils/payment.js — payment modes, totals, dates and CSV.

/** Every mode belongs to one of the two reports: cash or online. */
export const MODES = [
  { value: 'Cash', channel: 'cash' },
  { value: 'UPI', channel: 'online', ref: 'UPI transaction ID' },
  { value: 'Bank transfer', channel: 'online', ref: 'UTR number' },
  { value: 'Card', channel: 'online', ref: 'Card transaction ID' },
  { value: 'Cheque', channel: 'online', ref: 'Cheque number' },
];

export const modeOf = (value) => MODES.find((m) => m.value === value) || MODES[0];

export const money = (n) => Math.round((Number(n) || 0) * 100) / 100;

export const sumOf = (list) => money(list.reduce((s, p) => s + p.amount, 0));

/** 'Green  City ' and 'green city' are the same layout. */
export const layoutKey = (name) => String(name || '').trim().replace(/\s+/g, ' ').toLowerCase();

/** [{ key, name }] of the layouts found in a list of bookings or payments. */
export function layoutsOf(list) {
  const seen = new Map();
  list.forEach((x) => {
    const key = layoutKey(x.projectName);
    if (!seen.has(key)) seen.set(key, String(x.projectName || '').trim() || 'No layout name');
  });
  return [...seen].map(([key, name]) => ({ key, name }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export const byPlotNo = (a, b) => String(a.plotNumber || '')
  .localeCompare(String(b.plotNumber || ''), 'en', { numeric: true });

/** Date → yyyy-mm-dd in local time, for <input type="date">. */
export const isoDay = (d) => {
  if (!d) return '';
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

export const fromIso = (s) => (s ? new Date(`${s}T00:00:00`) : null);

/**
 * One row per booking: cash, online and total received in `payments`
 * (already filtered by date and layout), and the balance due today.
 * Two customers with the same name stay separate. A payment whose booking
 * was deleted still gets a row, so the totals match the payment lists.
 */
export function customerRows(accounts, payments) {
  const rows = new Map(accounts.map((a) => [a.id, {
    id: a.id,
    customerName: a.customerName,
    mobileNumber: a.mobileNumber,
    projectName: a.projectName,
    plotNumber: a.plotNumber,
    due: a.due,
    cash: 0,
    online: 0,
    received: 0,
    count: 0,
  }]));
  payments.forEach((p) => {
    if (!rows.has(p.bookingId)) {
      rows.set(p.bookingId, {
        id: p.bookingId,
        customerName: p.customerName,
        mobileNumber: p.mobileNumber,
        projectName: p.projectName,
        plotNumber: p.plotNumber,
        due: null,
        cash: 0,
        online: 0,
        received: 0,
        count: 0,
      });
    }
    const r = rows.get(p.bookingId);
    const k = p.channel === 'cash' ? 'cash' : 'online';
    r[k] = money(r[k] + p.amount);
    r.received = money(r.received + p.amount);
    r.count += 1;
  });
  return [...rows.values()].sort((a, b) => String(a.customerName || '')
    .localeCompare(String(b.customerName || '')) || byPlotNo(a, b));
}

export const customerTotals = (rows) => {
  const add = (k) => money(rows.reduce((s, r) => s + (r[k] || 0), 0));
  return { cash: add('cash'), online: add('online'), received: add('received'), due: add('due') };
};

const cell = (v) => {
  let s = String(v ?? '');
  // Stops a spreadsheet from running typed text as a formula.
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

export function downloadCsv(filename, list) {
  saveCsv(filename, [
    ['Date', 'Receipt', 'Customer', 'Layout', 'Plot', 'Mode', 'Reference', 'Remark', 'Received by', 'Amount'],
    ...list.map((p) => [
      isoDay(p.paidOn), p.id.slice(0, 8).toUpperCase(), p.customerName, p.projectName,
      p.plotNumber, p.mode, p.reference, p.remark, p.createdByName, p.amount,
    ]),
    ['', '', '', '', '', '', '', '', 'Total', sumOf(list)],
  ]);
}

/** `rows` from customerRows. Balance is left blank when the booking was deleted. */
export function downloadCustomersCsv(filename, rows) {
  const t = customerTotals(rows);
  saveCsv(filename, [
    ['Customer', 'Mobile', 'Layout', 'Plot', 'Cash received', 'Online received', 'Total received', 'Balance due today'],
    ...rows.map((r) => [
      r.customerName, r.mobileNumber, r.projectName, r.plotNumber,
      r.cash, r.online, r.received, r.due ?? '',
    ]),
    ['', '', '', 'Total', t.cash, t.online, t.received, t.due],
  ]);
}

function saveCsv(filename, rows) {
  const csv = `\uFEFF${rows.map((r) => r.map(cell).join(',')).join('\r\n')}`;
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
  'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function words(n) {
  if (n < 20) return ONES[n];
  if (n < 100) return `${TENS[Math.floor(n / 10)]} ${ONES[n % 10]}`.trim();
  const [size, name] = [[10000000, 'Crore'], [100000, 'Lakh'], [1000, 'Thousand'], [100, 'Hundred']]
    .find(([s]) => n >= s);
  return `${words(Math.floor(n / size))} ${name} ${words(n % size)}`.trim();
}

/** 551000 → 'Rupees Five Lakh Fifty One Thousand Only' */
export function amountInWords(amount) {
  const paise = Math.round((Number(amount) || 0) * 100);
  const rupees = Math.floor(paise / 100);
  const rest = paise % 100;
  return `Rupees ${words(rupees) || 'Zero'}${rest ? ` and ${words(rest)} Paise` : ''} Only`;
}
