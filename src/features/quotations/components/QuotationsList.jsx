import { useEffect, useMemo, useState } from 'react';

import { userUid } from '@/utils/quote';
import { watchEmployeeQuotations } from '@/services/quotationService';
import { MONO, inrFmt, shortDateFmt } from '@/theme/quotationTokens';

const DIM = '#7a655a';
const RED = '#c8102e';

const toDate = (v) => {
  if (!v) return null;
  if (typeof v.toDate === 'function') return v.toDate();
  if (typeof v.seconds === 'number') return new Date(v.seconds * 1000);
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};

const fmtDate = (v) => {
  const d = toDate(v);
  if (!d) return '—';
  try {
    return shortDateFmt.format(d);
  } catch {
    return '—';
  }
};

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

function Empty({ children }) {
  return (
    <div style={{
      fontFamily: MONO, fontSize: 13, color: DIM, lineHeight: 1.7,
      padding: '34px 18px', textAlign: 'center',
    }}>
      {children}
    </div>
  );
}

export default function QuotationsList({ user, onOpen }) {
  const uid = userUid(user);
  const isAdmin = user?.role === 'admin';

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [term, setTerm] = useState('');

  useEffect(() => {
    if (!uid) {
      setLoading(false);
      setErr('Not signed in.');
      return undefined;
    }

    setLoading(true);
    setErr('');

    const onChange = (list) => {
      setRows(Array.isArray(list) ? list : []);
      setLoading(false);
    };

    const onError = (e) => {
      setLoading(false);
      if (e?.code === 'permission-denied') {
        setErr('Firestore refused to read quotations. Check firestore.rules.');
      } else {
        setErr(e?.message || 'Could not load quotations.');
      }
      console.error('[quotations]', e);
    };

    return watchEmployeeQuotations(uid, onChange, onError, { isAdmin });
  }, [uid, isAdmin]);

  const visible = useMemo(() => {
    const t = term.trim().toLowerCase();
    if (!t) return rows;
    return rows.filter((q) => [
      q.customerName, q.mobileNumber, q.plotNumber, q.projectName, q.createdByName,
    ].some((v) => String(v || '').toLowerCase().includes(t)));
  }, [rows, term]);

  const total = useMemo(
    () => visible.reduce((sum, q) => sum + num(q.finalTotalAmount), 0),
    [visible],
  );

  return (
    <div>
      <input
        value={term}
        onChange={(e) => setTerm(e.target.value)}
        placeholder="Search customer, mobile, plot"
        aria-label="Search quotations"
        style={{
          width: '100%', boxSizing: 'border-box', padding: '11px 14px',
          marginBottom: 14, background: '#ffffff',
          border: '1px solid rgba(90, 62, 27, 0.18)', borderRadius: 12,
          color: '#3a2418', fontFamily: 'inherit', fontSize: 14, outline: 'none',
        }}
      />

      {!loading && !err && visible.length > 0 && (
        <div style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'baseline',
          gap: 12, marginBottom: 12, fontFamily: MONO, fontSize: 12, color: DIM,
        }}>
          <span>
            {visible.length} quotation{visible.length === 1 ? '' : 's'}
            {term ? ` of ${rows.length}` : ''}
          </span>
          <span>{inrFmt.format(total)}</span>
        </div>
      )}

      {loading && <Empty>Loading quotations…</Empty>}

      {!loading && err && (
        <div
          role="alert"
          style={{
            fontFamily: MONO, fontSize: 13, color: RED, lineHeight: 1.7,
            padding: '18px 16px', border: '1px solid rgba(230,138,114,0.35)',
            borderRadius: 10, background: 'rgba(230,138,114,0.06)',
          }}
        >
          {err}
        </div>
      )}

      {!loading && !err && rows.length === 0 && (
        <Empty>
          No quotations yet.
          <br />
          Click New quotation to create one.
        </Empty>
      )}

      {!loading && !err && rows.length > 0 && visible.length === 0 && (
        <Empty>Nothing matches “{term}”.</Empty>
      )}

      <div style={{ display: 'grid', gap: 9 }}>
        {visible.map((q, i) => (
          <button
            key={q.id || i}
            type="button"
            onClick={() => onOpen?.(q)}
            style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'baseline',
              gap: 14, width: '100%', textAlign: 'left', cursor: 'pointer',
              padding: '14px 16px', background: '#ffffff',
              border: '1px solid rgba(90, 62, 27, 0.14)', borderRadius: 14,
              boxShadow: '0 12px 26px -22px rgba(90, 62, 27, 0.45)',
            }}
          >
            <span style={{ minWidth: 0 }}>
              <span style={{
                display: 'block', fontFamily: "'Zilla Slab', Georgia, serif", fontSize: 17, fontWeight: 700,
                color: '#5c1a1f', wordBreak: 'break-word',
              }}>
                {q.customerName || 'Unnamed customer'}
              </span>
              <span style={{
                display: 'block', fontFamily: MONO, fontSize: 12, color: DIM, marginTop: 3,
              }}>
                Plot {q.plotNumber || '—'} · {fmtDate(q.quotationDate)}
                {isAdmin && q.createdByName ? ` · ${q.createdByName}` : ''}
              </span>
            </span>
            <span style={{
              fontFamily: MONO, fontSize: 14, fontWeight: 700, color: '#b0472a', whiteSpace: 'nowrap',
            }}>
              {inrFmt.format(num(q.finalTotalAmount))}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
