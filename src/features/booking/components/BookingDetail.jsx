import { useState } from 'react';

import { MONO, SANS, inrFmt, plainFmt, shortDateFmt } from '@/theme/quotationTokens';
import { previewBooking, printBooking } from '@/utils/bookingHtml';
import { deleteBooking } from '@/services/bookingService';
import '@/styles/Quotationmodal.css';

const GREEN = '#246b3b';
const AMBER = '#b0472a';
const MAROON = '#5c1a1f';
const LINE = 'rgba(90, 62, 27, 0.14)';

const fmtDate = (d) => (d ? shortDateFmt.format(d) : 'Not set');

const Row = ({ label, value, strong, auto }) => (
  <div style={{
    display: 'flex', justifyContent: 'space-between', gap: 12,
    padding: '9px 0', borderBottom: `1px solid ${LINE}`,
    fontFamily: MONO, fontSize: strong ? 14 : 13,
    fontWeight: strong ? 700 : 500,
    color: strong ? MAROON : auto ? GREEN : '#3a2418',
  }}>
    <span>{label}</span><span>{inrFmt.format(value)}</span>
  </div>
);

const Section = ({ title, children }) => (
  <div style={{ marginTop: 18 }}>
    <div style={{
      fontFamily: SANS, fontSize: 12, color: '#7a655a', fontWeight: 700,
      letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 4,
    }}>
      {title}
    </div>
    {children}
  </div>
);

const Fact = ({ label, value }) => (
  <div style={{ minWidth: 0 }}>
    <div style={{
      fontFamily: SANS, fontSize: 10, letterSpacing: '0.12em',
      textTransform: 'uppercase', color: '#7a655a', marginBottom: 3,
    }}>
      {label}
    </div>
    <div style={{
      fontFamily: MONO, fontSize: 13, fontWeight: 600, color: '#3a2418', wordBreak: 'break-word',
    }}>
      {value || '—'}
    </div>
  </div>
);

export default function BookingDetail({
  booking: q, canDelete = false, onClose, onEdit, onDeleted,
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const agreement = q.totalPlotAmount * 0.20;
  const stampReg = q.stampDutyAmount + q.registrationAmount;
  // Same rule as the printed form: the sections always add up to the final total.
  const adminOnly = q.finalTotalAmount - q.totalPlotAmount - stampReg;

  // Both open a window and return a promise, so the result has to be awaited.
  const openSheet = async (openFn) => {
    setErr('');
    try {
      if (!(await openFn(q))) setErr('The window was blocked. Allow pop-ups for this site.');
    } catch (e) {
      setErr(e?.message || 'Could not open the booking form.');
    }
  };

  const print = () => openSheet(printBooking);
  const preview = () => openSheet(previewBooking);

  const remove = async () => {
    if (!q.id) return;
    setBusy(true);
    try {
      await deleteBooking(q.id);
      if (onDeleted) onDeleted(q.id);
      else onClose();
    } catch (e) {
      setBusy(false);
      setErr(e?.message || 'Could not delete this booking.');
    }
  };

  const milestones = [
    ['Booking', q.bookingDate],
    ['Down payment', q.downPaymentDate],
    ['Sale deed', q.saleDeederDate],
  ];

  const btn = {
    padding: '13px 20px', borderRadius: 8, fontFamily: SANS, fontSize: 14,
    letterSpacing: '0.08em', textTransform: 'uppercase', cursor: 'pointer',
    touchAction: 'manipulation',
  };

  return (
    <div
      onClick={onClose}
      role="presentation"
      style={{
        position: 'fixed', inset: 0, background: 'rgba(58, 36, 24, 0.48)',
        backdropFilter: 'blur(4px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: 16, zIndex: 40,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label={`Booking for ${q.customerName}`}
        className="qm-detail-card"
        style={{
          width: '100%', maxWidth: 560, background: '#ffffff', border: `1px solid ${LINE}`,
          borderRadius: 18, padding: 22, maxHeight: '90vh', overflowY: 'auto',
          WebkitOverflowScrolling: 'touch', boxSizing: 'border-box',
          boxShadow: '0 28px 60px -24px rgba(58, 36, 24, 0.42)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{
              fontFamily: SANS, fontSize: 10.5, fontWeight: 700, letterSpacing: '0.14em',
              textTransform: 'uppercase', color: AMBER,
            }}>
              Booking{q.id ? ` · ${q.id.slice(0, 8).toUpperCase()}` : ''}
            </div>
            <div style={{
              fontFamily: "'Zilla Slab', Georgia, serif", fontSize: 25, color: MAROON, fontWeight: 700,
              letterSpacing: '0.01em', marginTop: 2, wordBreak: 'break-word',
            }}>
              {q.customerName || 'Unnamed customer'}
            </div>
            <div style={{ fontFamily: MONO, fontSize: 12, color: '#7a655a', marginTop: 4 }}>
              {q.projectName} · Plot {q.plotNumber} · {fmtDate(q.quotationDate)}
            </div>
          </div>
          <button
            type="button" onClick={onClose} aria-label="Close"
            style={{
              background: 'none', border: 'none', color: '#7a655a',
              fontSize: 22, lineHeight: 1, cursor: 'pointer', padding: 4,
            }}
          >
            ×
          </button>
        </div>

        <Section title="Details">
          <div style={{
            display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
            gap: 12, padding: '12px 14px', background: '#fdfaf5',
            border: `1px solid ${LINE}`, borderRadius: 12,
          }}>
            <Fact label="Mobile" value={q.mobileNumber} />
            {q.customerEmail && <Fact label="Email" value={q.customerEmail} />}
            <Fact label="Plot size" value={`${plainFmt.format(q.plotSize)} sq ft`} />
            <Fact label="Rate" value={`${inrFmt.format(q.ratePerSqFt)}/sq ft`} />
            <Fact label="Prepared by" value={q.createdByName} />
            {q.address && <Fact label="Address" value={q.address} />}
          </div>
        </Section>

        <Section title="Plot amount">
          <Row label="Total plot amount" value={q.totalPlotAmount} strong />
          <Row label="Agreement (20%)" value={agreement} auto />
          <Row label="Booking" value={q.bookingAmount} />
          <Row label="Down payment" value={q.downPayment} />
          <Row label="Remaining" value={q.loanAmount} auto />
        </Section>

        <Section title="Payment milestones">
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
            {milestones.map(([label, date]) => (
              <span
                key={label}
                style={{
                  flex: '1 1 140px', padding: '9px 11px', borderRadius: 9,
                  border: `1px solid ${date ? 'rgba(176,71,42,0.35)' : LINE}`,
                  background: date ? 'rgba(200,115,58,0.08)' : '#fdfaf5',
                }}
              >
                <span style={{
                  display: 'block', fontFamily: SANS, fontSize: 10,
                  letterSpacing: '0.12em', textTransform: 'uppercase',
                  color: date ? AMBER : '#7a655a', marginBottom: 3,
                }}>
                  {label}
                </span>
                <span style={{
                  fontFamily: MONO, fontSize: 12,
                  color: date ? '#3a2418' : '#9c887d',
                }}>
                  {fmtDate(date)}
                </span>
              </span>
            ))}
          </div>
        </Section>

        <Section title="Stamp duty & registration">
          <Row label={`Stamp duty (${Math.round(q.stampDutyPercent)}%)`} value={q.stampDutyAmount} />
          <Row label="Registration" value={q.registrationAmount} />
          <Row label="Sub total" value={stampReg} strong />
        </Section>

        <Section title="Administrative charges">
          <Row label="Mutation & 7/12" value={q.mutation} />
          <Row label="Maintenance (3 years)" value={q.societyCharges} />
          <Row label="Admin total" value={adminOnly} strong />
        </Section>

        <div style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'baseline',
          gap: 12, padding: '14px 16px', marginTop: 18,
          background: '#fdfaf5', border: `1px solid ${LINE}`, borderRadius: 12,
        }}>
          <span style={{
            fontFamily: SANS, fontSize: 12, fontWeight: 700, letterSpacing: '0.12em',
            textTransform: 'uppercase', color: '#7a655a',
          }}>
            Final total
          </span>
          <span style={{ fontFamily: MONO, fontSize: 22, fontWeight: 700, color: GREEN }}>
            {inrFmt.format(q.finalTotalAmount)}
          </span>
        </div>

        {err && (
          <div style={{ fontFamily: MONO, fontSize: 12, color: '#c8102e', marginTop: 12 }}>
            {err}
          </div>
        )}

        <div style={{ display: 'flex', gap: 10, marginTop: 18, flexWrap: 'wrap' }}>
          <button
            type="button" onClick={print}
            style={{
              ...btn, flex: '1 1 170px', border: 'none',
              background: MAROON, color: '#ffffff', fontWeight: 700, letterSpacing: '0.08em',
            }}
          >
            Print / PDF
          </button>
          <button
            type="button" onClick={preview}
            style={{
              ...btn, flex: '0 1 130px', background: '#ffffff',
              border: `1px solid ${LINE}`, color: '#3a2418',
            }}
          >
            Preview
          </button>
          {onEdit && (
            <button
              type="button" onClick={() => onEdit(q)}
              style={{
                ...btn, flex: '0 1 110px', background: '#ffffff',
                border: `1px solid ${LINE}`, color: '#3a2418',
              }}
            >
              Edit
            </button>
          )}
          {canDelete && q.id && (
            <button
              type="button"
              onClick={confirmDelete ? remove : () => setConfirmDelete(true)}
              disabled={busy}
              style={{
                ...btn, flex: '0 1 130px', background: 'rgba(200,16,46,0.05)',
                border: '1px solid rgba(200,16,46,0.35)', color: '#c8102e',
              }}
            >
              {busy ? 'Deleting…' : confirmDelete ? 'Confirm delete' : 'Delete'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
