import { env } from '@/config/env';
import { formatDate, formatINR, formatNumber } from '@/utils/format';

const KV = ({ k, v, total }) => (
  <div className={`qs-kv ${total ? 'total' : ''}`}><span>{k}</span><b>{v || '—'}</b></div>
);

/** A long value wraps onto a second line, so it counts as taller when balancing the columns. */
const rowWeight = ([, v]) => 1 + (String(v ?? '').length > 22 ? 1 : 0);

/**
 * The booking form on screen, in the QuotationSheet layout and CSS (qs-*).
 * It shows the fields BookingModal saves. Each section goes into whichever
 * of the two columns is shorter at that point.
 */
export function BookingSheet({ booking: b, fixed = false, sheetRef }) {
  const refNo = b.id ? b.id.slice(0, 8).toUpperCase() : '';
  const stampReg = b.stampDutyAmount + b.registrationAmount;
  const adminOnly = b.finalTotalAmount - b.totalPlotAmount - stampReg;
  const cur = formatINR;

  // [label, value, isTotal?] — falsy entries are skipped
  const defs = [
    ['Customer Details', [
      ['Name', b.customerName], ['Mobile', b.mobileNumber], ['Address', b.address],
    ]],
    ['Project Details', [
      ['Project', b.projectName], ['Plot No.', b.plotNumber],
      ['Plot Size', `${formatNumber(b.plotSize)} sq ft`], ['Rate', `${cur(b.ratePerSqFt)} / sq ft`],
      ['Prepared by', b.createdByName],
    ]],
    ['Plot Amount', [
      [`Total Plot Amount (${formatNumber(b.plotSize)} × ${cur(b.ratePerSqFt)})`, cur(b.totalPlotAmount)],
      ['Agreement (20%)', cur(b.totalPlotAmount * 0.20)],
      ['Booking Amount', cur(b.bookingAmount)],
      ['Down Payment', cur(b.downPayment)],
      ['Balance Amount', cur(b.loanAmount), true],
    ]],
    ['Stamp Duty & Registration', stampReg > 0 && [
      [`Stamp Duty (${Math.round(b.stampDutyPercent)}%)`, cur(b.stampDutyAmount)],
      ['Registration', cur(b.registrationAmount)],
      ['Total', cur(stampReg), true],
    ]],
    ['Administrative Charges', adminOnly !== 0 && [
      ['Mutation & 7/12', cur(b.mutation)],
      ['Maintenance (3 Years)', cur(b.societyCharges)],
      ['Total', cur(adminOnly), true],
    ]],
    ['Payment Milestone Dates', [
      b.bookingDate && ['Booking Date', formatDate(b.bookingDate)],
      b.downPaymentDate && ['Down Payment Date', formatDate(b.downPaymentDate)],
      b.saleDeederDate && ['Sale Deed Date', formatDate(b.saleDeederDate)],
    ]],
  ];
  const sections = defs
    .map(([title, rows], order) => ({ title, order, rows: (rows || []).filter(Boolean) }))
    .filter((sec) => sec.rows.length > 0);

  // each section goes to the shorter column (ties → left); `order` restores reading order on phones
  const cols = [{ h: 0, items: [] }, { h: 0, items: [] }];
  sections.forEach((sec) => {
    const col = cols[0].h <= cols[1].h ? cols[0] : cols[1];
    col.items.push(sec);
    col.h += 2 + sec.rows.reduce((sum, r) => sum + rowWeight(r), 0);
  });

  return (
    <div className={`qs-sheet ${fixed ? 'qs-fixed' : ''}`} ref={sheetRef}>
      <div className="qs-head">
        <img src="/logo.png" alt="" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
        <div className="qs-title">
          <h2>{(b.projectName || env.companyName || '').toUpperCase()}</h2>
          <div>{env.companyTagline}</div>
        </div>
        <div className="qs-meta">
          <span className="qs-badge">BOOKING FORM</span>
          <div>{formatDate(b.quotationDate)}</div>
          {refNo && <small>Ref: {refNo}</small>}
        </div>
      </div>

      <div className="qs-cols">
        {cols.map((col, i) => (
          <div className="qs-col" key={i}>
            {col.items.map((sec) => (
              <div className="qs-sec" key={sec.title} style={{ order: sec.order }}>
                <h5>{sec.title}</h5>
                {sec.rows.map(([k, v, total]) => <KV key={k} k={k} v={v} total={total} />)}
              </div>
            ))}
          </div>
        ))}
      </div>

      <div className="qs-grand"><span>FINAL TOTAL AMOUNT</span><span>{cur(b.finalTotalAmount)}</span></div>
      <div className="qs-sign"><div>Customer Signature</div><div>Authorized Signature</div></div>
    </div>
  );
}