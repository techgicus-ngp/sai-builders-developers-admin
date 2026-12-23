import { useEffect, useRef, useState } from 'react';

import { deleteSiteVisit } from '@/services/siteVisitService';
import { MONO, SANS } from '@/theme/quotationTokens';

const MAROON = '#5c1a1f';
const DIM = '#7a655a';
const LINE = 'rgba(90, 62, 27, 0.14)';

const dateTime = new Intl.DateTimeFormat('en-IN', {
  day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true,
});

const btn = {
  padding: '12px 18px', borderRadius: 8, fontFamily: SANS, fontSize: 14, fontWeight: 700,
  letterSpacing: '0.06em', textTransform: 'uppercase', textAlign: 'center', textDecoration: 'none',
  cursor: 'pointer', flex: '1 1 140px', boxSizing: 'border-box',
  background: '#ffffff', border: `1px solid ${LINE}`, color: '#3a2418',
};

function Fact({ label, children, wide }) {
  return (
    <div style={{ minWidth: 0, gridColumn: wide ? '1 / -1' : undefined }}>
      <div style={{
        fontFamily: SANS, fontSize: 11, letterSpacing: '0.12em', textTransform: 'uppercase',
        color: DIM, marginBottom: 3,
      }}>
        {label}
      </div>
      <div style={{
        fontFamily: MONO, fontSize: 13, fontWeight: 600, lineHeight: 1.55,
        overflowWrap: 'anywhere', whiteSpace: 'pre-wrap',
      }}>
        {children || '—'}
      </div>
    </div>
  );
}

export default function SiteVisitDetail({ visit: v, canDelete = false, onClose }) {
  const closeRef = useRef(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [photoFailed, setPhotoFailed] = useState(false);

  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape') onCloseRef.current(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const hasPlace = v.latitude !== 0 || v.longitude !== 0;

  const remove = async () => {
    if (!confirm) { setConfirm(true); return; }
    setBusy(true);
    setErr('');
    try {
      await deleteSiteVisit(v.id);
      onClose();
    } catch (e) {
      setBusy(false);
      setErr(e?.message || 'Could not delete this site visit.');
    }
  };

  return (
    <div
      onClick={onClose}
      role="presentation"
      style={{
        position: 'fixed', inset: 0, background: 'rgba(58, 36, 24, 0.48)', backdropFilter: 'blur(4px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, zIndex: 40,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={`Site visit by ${v.customerName}`}
        style={{
          width: '100%', maxWidth: 560, maxHeight: '90vh', overflowY: 'auto', boxSizing: 'border-box',
          background: '#ffffff', color: '#3a2418', border: `1px solid ${LINE}`, borderRadius: 18, padding: 22,
          boxShadow: '0 28px 60px -24px rgba(58, 36, 24, 0.42)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 16 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{
              fontFamily: SANS, fontSize: 11, fontWeight: 700, letterSpacing: '0.14em',
              textTransform: 'uppercase', color: '#b0472a',
            }}>
              Site visit
            </div>
            <div style={{
              fontFamily: "'Zilla Slab', Georgia, serif", fontSize: 25, fontWeight: 700,
              color: MAROON, marginTop: 2, overflowWrap: 'anywhere',
            }}>
              {v.customerName || 'Unnamed customer'}
            </div>
            <div style={{ fontFamily: MONO, fontSize: 12, color: DIM, marginTop: 4 }}>
              {v.visitDate ? dateTime.format(v.visitDate) : 'No date saved'}
            </div>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close"
            style={{
              background: 'none', border: 'none', color: DIM, fontSize: 24, lineHeight: 1,
              cursor: 'pointer', padding: 6,
            }}
          >
            ×
          </button>
        </div>

        {v.photo && !photoFailed && (
          <img
            src={v.photo}
            alt={`Visit with ${v.customerName || 'the customer'}`}
            onError={() => setPhotoFailed(true)}
            style={{
              display: 'block', width: '100%', maxHeight: 340, objectFit: 'contain',
              background: '#f3e6d2', borderRadius: 12, marginBottom: 14,
            }}
          />
        )}
        {photoFailed && (
          <p style={{ margin: '0 0 14px', fontSize: 13, color: DIM }}>The photo could not be shown.</p>
        )}

        <div style={{
          display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 14,
          padding: '14px 16px', background: '#fdfaf5', border: `1px solid ${LINE}`, borderRadius: 12,
        }}>
          <Fact label="Mobile">{v.customerPhone}</Fact>
          <Fact label="Project">{v.projectInterest}</Fact>
          <Fact label="Plot">{v.plotNumber}</Fact>
          <Fact label="Employee">{v.employeeName}</Fact>
          <Fact label="Location" wide>{v.locationAddress}</Fact>
          <Fact label="Remarks" wide>{v.remarks}</Fact>
        </div>

        {err && <div role="alert" style={{ fontSize: 13, color: '#c8102e', marginTop: 12 }}>{err}</div>}

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 18 }}>
          {v.customerPhone && (
            <a
              href={`tel:${v.customerPhone.replace(/[^\d+]/g, '')}`}
              style={{ ...btn, background: MAROON, borderColor: MAROON, color: '#ffffff' }}
            >
              Call
            </a>
          )}
          {hasPlace && (
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${v.latitude},${v.longitude}`}
              target="_blank"
              rel="noreferrer"
              style={btn}
            >
              Open map
            </a>
          )}
          {canDelete && (
            <button
              type="button"
              onClick={remove}
              disabled={busy}
              style={{
                ...btn, background: 'rgba(200,16,46,0.05)', color: '#c8102e',
                borderColor: 'rgba(200,16,46,0.35)',
              }}
            >
              {busy ? 'Deleting…' : confirm ? 'Confirm delete' : 'Delete'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
