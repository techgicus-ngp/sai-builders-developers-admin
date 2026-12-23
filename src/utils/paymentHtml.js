// src/utils/paymentHtml.js — printed receipt and payment report, same look as quotationHtml.js.
import logoAsset from '@/assets/sai-logo.png';
import { amountInWords, customerTotals, sumOf } from './payment';

const COMPANY = 'Sai Builders';
const BLUE = '#1565C0';
const DEEP = '#0D47A1';
const LIGHT = '#E3F2FD';
const DIVIDER = '#BBDEFB';

const inr = (n) => {
  const v = Number(n) || 0;
  return `₹${v.toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 })}`;
};
const day = (d) => (d
  ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
  : '—');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]));

const page = (title, tag, meta, logo, body) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title>
<style>
  @page { size: A4; margin: 10mm 9mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font: 11px/1.45 'Noto Sans', 'Inter', system-ui, sans-serif; color: #111;
    -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .bar { background: ${BLUE}; color: #fff; border-radius: 8px; padding: 10px 16px;
    display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
  .brand { display: flex; align-items: center; gap: 10px; }
  .brand img { width: 70px; padding: 3px; background: #fff; border-radius: 6px; }
  h1 { margin: 0; font-size: 17px; letter-spacing: 1px; }
  .tag { background: #fff; color: ${BLUE}; font-weight: 700; font-size: 12px; padding: 3px 12px;
    border-radius: 14px; display: inline-block; }
  .meta { text-align: right; margin-top: 4px; font-size: 10px; }
  table { width: 100%; border-collapse: collapse; }
  .facts td { padding: 6px 10px; border-bottom: 1px solid ${DIVIDER}; overflow-wrap: anywhere; }
  .facts td:first-child { width: 150px; color: #616161; }
  .facts td:last-child { font-weight: 600; }
  .paid { background: ${DEEP}; color: #fff; border-radius: 6px; padding: 10px 16px; margin: 10px 0;
    display: flex; justify-content: space-between; align-items: center; font-weight: 700; font-size: 13px; }
  .paid span:last-child { font-size: 20px; }
  .sign { display: flex; justify-content: space-between; margin-top: 60px; }
  .sign div { width: 180px; border-top: 1px solid #9E9E9E; padding-top: 4px; text-align: center; }
  .list thead { display: table-header-group; }
  .list tr { break-inside: avoid; }
  .list th { background: ${BLUE}; color: #fff; text-align: left; padding: 5px 7px; font-size: 10px; }
  .list td { padding: 5px 7px; border-bottom: 1px solid ${DIVIDER}; vertical-align: top;
    font-size: 10px; overflow-wrap: anywhere; }
  .list tbody tr:nth-child(even) { background: ${LIGHT}; }
  .list .n { text-align: right; white-space: nowrap; }
  .list tfoot { display: table-row-group; }
  .list tfoot td { background: ${DEEP}; color: #fff; font-weight: 700; }
  .totals { display: flex; gap: 8px; margin-bottom: 10px; }
  .totals div { flex: 1; border: 1px solid ${DIVIDER}; border-radius: 6px; padding: 7px 12px; background: ${LIGHT}; }
  .totals b { display: block; font-size: 15px; }
</style></head><body>
  <div class="bar">
    <div class="brand">${logo ? `<img src="${esc(logo)}" alt="">` : ''}<h1>${esc(COMPANY)}</h1></div>
    <div style="text-align:right"><span class="tag">${esc(tag)}</span>
      ${meta.map((m) => `<div class="meta">${esc(m)}</div>`).join('')}</div>
  </div>
  ${body}
</body></html>`;

/** `summary` = { total, paidTillNow, due } of the booking. */
export function receiptHtml(p, summary, logo = '') {
  const facts = [
    ['Received from', p.customerName],
    ['Mobile', p.mobileNumber],
    ['Layout', p.projectName],
    ['Plot number', p.plotNumber],
    ['Payment mode', p.mode],
    p.reference && ['Reference', p.reference],
    p.remark && ['Remark', p.remark],
    ['Received by', p.createdByName],
  ].filter(Boolean);
  const ref = p.id.slice(0, 8).toUpperCase();
  return page(`Receipt ${ref}`, 'PAYMENT RECEIPT', [`Date: ${day(p.paidOn)}`, `Receipt: ${ref}`], logo, `
  <table class="facts">${facts.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v || '—')}</td></tr>`).join('')}</table>
  <div class="paid"><span>AMOUNT RECEIVED</span><span>${inr(p.amount)}</span></div>
  <p><b>${esc(amountInWords(p.amount))}</b></p>
  <table class="facts">
    <tr><td>Booking total</td><td>${inr(summary.total)}</td></tr>
    <tr><td>Total paid as of today</td><td>${inr(summary.paidTillNow)}</td></tr>
    <tr><td>Balance due as of today</td><td>${inr(summary.due)}</td></tr>
  </table>
  <div class="sign"><div>Customer Signature</div><div>Authorized Signature</div></div>`);
}

export function reportHtml(list, { title, period, layout }, logo = '') {
  const cash = list.filter((p) => p.channel === 'cash');
  const online = list.filter((p) => p.channel !== 'cash');
  const both = cash.length > 0 && online.length > 0;
  return page(title, title.toUpperCase(), [`Period: ${period}`, `Layout: ${layout}`], logo, `
  <div class="totals">
    ${both ? `<div>Cash<b>${inr(sumOf(cash))}</b></div><div>Online<b>${inr(sumOf(online))}</b></div>` : ''}
    <div>Total (${list.length} payment${list.length === 1 ? '' : 's'})<b>${inr(sumOf(list))}</b></div>
  </div>
  <table class="list">
    <thead><tr><th>Date</th><th>Customer</th><th>Layout / Plot</th><th>Mode</th><th>Remark</th><th>Received by</th><th class="n">Amount</th></tr></thead>
    <tbody>${list.map((p) => `<tr><td style="white-space:nowrap">${day(p.paidOn)}</td><td>${esc(p.customerName)}</td>
      <td>${esc(p.projectName)} / ${esc(p.plotNumber)}</td>
      <td>${esc(p.mode)}${p.reference ? `<br>${esc(p.reference)}` : ''}</td>
      <td>${esc(p.remark || '—')}</td><td>${esc(p.createdByName || '—')}</td><td class="n">${inr(p.amount)}</td></tr>`).join('')}</tbody>
  </table>`);
}

export function customerReportHtml(rows, { period, layout }, logo = '') {
  const t = customerTotals(rows);
  return page('Customer payment report', 'CUSTOMER PAYMENT REPORT', [`Period: ${period}`, `Layout: ${layout}`], logo, `
  <div class="totals">
    <div>Cash received<b>${inr(t.cash)}</b></div>
    <div>Online received<b>${inr(t.online)}</b></div>
    <div>Total received<b>${inr(t.received)}</b></div>
  </div>
  <table class="list">
    <thead><tr><th>#</th><th>Customer</th><th>Layout / Plot</th><th class="n">Cash</th><th class="n">Online</th><th class="n">Total received</th><th class="n">Balance due today</th></tr></thead>
    <tbody>${rows.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.customerName)}${r.mobileNumber ? `<br>${esc(r.mobileNumber)}` : ''}</td>
      <td>${esc(r.projectName)} / ${esc(r.plotNumber)}</td><td class="n">${inr(r.cash)}</td><td class="n">${inr(r.online)}</td>
      <td class="n"><b>${inr(r.received)}</b></td><td class="n">${r.due === null ? '—' : inr(r.due)}</td></tr>`).join('')}</tbody>
    <tfoot><tr><td colspan="3">Total (${rows.length} customer${rows.length === 1 ? '' : 's'})</td><td class="n">${inr(t.cash)}</td><td class="n">${inr(t.online)}</td><td class="n">${inr(t.received)}</td><td class="n">${inr(t.due)}</td></tr></tfoot>
  </table>`);
}

let cachedLogo = '';

async function logoAsDataUrl() {
  if (cachedLogo) return cachedLogo;
  try {
    const blob = await (await fetch(logoAsset)).blob();
    cachedLogo = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    return cachedLogo;
  } catch {
    return new URL(logoAsset, window.location.href).href;
  }
}

/** Resolves to false when the browser blocked the pop-up. */
async function openAndPrint(build) {
  const w = window.open('', '_blank', 'width=900,height=1200');
  if (!w) return false;
  const logo = await logoAsDataUrl();
  w.document.write(build(logo));
  w.document.close();
  await Promise.all([...w.document.images].map((img) => (img.complete
    ? null
    : new Promise((resolve) => { img.onload = img.onerror = resolve; }))));
  w.focus();
  w.print();
  return true;
}

export const printReceipt = (p, summary) => openAndPrint((logo) => receiptHtml(p, summary, logo));
export const printCustomerReport = (rows, opts) => openAndPrint((logo) => customerReportHtml(rows, opts, logo));
export const printReport = (list, opts) => openAndPrint((logo) => reportHtml(list, opts, logo));
