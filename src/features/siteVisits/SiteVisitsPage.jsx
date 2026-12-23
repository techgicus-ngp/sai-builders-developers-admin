import { useEffect, useMemo, useState } from 'react';

import { useAuth } from '@/context/AuthContext';
import { watchSiteVisits } from '@/services/siteVisitService';
import { MONO, SANS, shortDateFmt } from '@/theme/quotationTokens';
import { userUid } from '@/utils/quote';
import SiteVisitDetail from './components/SiteVisitDetail';

const DIM = '#7a655a';
const RED = '#c8102e';

const control = {
  width: '100%', boxSizing: 'border-box', padding: '11px 14px', background: '#ffffff',
  border: '1px solid rgba(90, 62, 27, 0.18)', borderRadius: 12,
  color: '#3a2418', fontFamily: 'inherit', fontSize: 14,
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

/** /site-visits — admins see every visit; employees see only their own. */
export default function SiteVisitsPage() {
  const { user, isAdmin } = useAuth();
  const uid = userUid(user);

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [term, setTerm] = useState('');
  const [employee, setEmployee] = useState('');
  const [selectedId, setSelectedId] = useState('');

  useEffect(() => {
    if (!uid) {
      setLoading(false);
      setErr('Not signed in.');
      return undefined;
    }
    setLoading(true);
    setErr('');
    return watchSiteVisits(
      uid,
      (list) => { setRows(list); setLoading(false); },
      (e) => {
        console.error('[site visits]', e);
        setLoading(false);
        setErr(e?.code === 'permission-denied'
          ? 'Firestore refused to read site visits. Check firestore.rules.'
          : e?.message || 'Could not load site visits.');
      },
      { isAdmin },
    );
  }, [uid, isAdmin]);

  const employees = useMemo(() => {
    const seen = new Map();
    rows.forEach((v) => { if (v.employeeId) seen.set(v.employeeId, v.employeeName || 'Unnamed employee'); });
    return [...seen].sort((a, b) => a[1].localeCompare(b[1]));
  }, [rows]);

  const visible = useMemo(() => {
    const t = term.trim().toLowerCase();
    return rows.filter((v) => (!employee || v.employeeId === employee)
      && (!t || [v.customerName, v.customerPhone, v.projectInterest, v.plotNumber, v.employeeName, v.remarks]
        .some((x) => x.toLowerCase().includes(t))));
  }, [rows, term, employee]);

  const selected = rows.find((v) => v.id === selectedId) || null;
  const ready = !loading && !err;

  return (
    <div style={{
      minHeight: '100%', background: '#f8efe0', color: '#3a2418',
      padding: '22px 18px 60px', boxSizing: 'border-box',
    }}>
      <div style={{ maxWidth: 720, margin: '0 auto' }}>
        <div style={{ marginBottom: 18 }}>
          <div style={{
            fontFamily: SANS, fontSize: 11, fontWeight: 700, letterSpacing: '0.14em',
            textTransform: 'uppercase', color: '#b0472a',
          }}>
            {user?.name || 'Sai Builders'}
          </div>
          <h1 style={{
            fontFamily: "'Zilla Slab', Georgia, serif", fontSize: 28, fontWeight: 700,
            color: '#5c1a1f', letterSpacing: '0.01em', margin: '2px 0 0',
          }}>
            Site Visits
          </h1>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
          <input
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Search customer, mobile, project, plot"
            aria-label="Search site visits"
            style={{ ...control, flex: '2 1 260px', width: 'auto', minWidth: 0 }}
          />
          {isAdmin && employees.length > 1 && (
            <select
              value={employee}
              onChange={(e) => setEmployee(e.target.value)}
              aria-label="Employee"
              style={{ ...control, flex: '1 1 170px', width: 'auto', minWidth: 0 }}
            >
              <option value="">All employees</option>
              {employees.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          )}
        </div>

        {loading && <Empty>Loading site visits…</Empty>}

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

        {ready && rows.length === 0 && <Empty>No site visits yet.</Empty>}
        {ready && rows.length > 0 && visible.length === 0 && <Empty>No site visit matches.</Empty>}

        {ready && visible.length > 0 && (
          <>
            <div style={{ marginBottom: 12, fontFamily: MONO, fontSize: 12, color: DIM }}>
              {visible.length} site visit{visible.length === 1 ? '' : 's'}
              {visible.length !== rows.length ? ` of ${rows.length}` : ''}
            </div>
            <div style={{ display: 'grid', gap: 9 }}>
              {visible.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setSelectedId(v.id)}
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
                      display: 'block', fontFamily: "'Zilla Slab', Georgia, serif", fontSize: 17,
                      fontWeight: 700, color: '#5c1a1f', overflowWrap: 'anywhere',
                    }}>
                      {v.customerName || 'Unnamed customer'}
                    </span>
                    <span style={{
                      display: 'block', fontFamily: MONO, fontSize: 12, color: DIM, marginTop: 3,
                      overflowWrap: 'anywhere',
                    }}>
                      {[v.projectInterest, v.plotNumber && `Plot ${v.plotNumber.replace(/^plot\s*/i, '')}`, isAdmin && v.employeeName]
                        .filter(Boolean).join(' · ') || 'No project given'}
                    </span>
                  </span>
                  <span style={{
                    fontFamily: MONO, fontSize: 13, fontWeight: 700, color: '#b0472a', whiteSpace: 'nowrap',
                  }}>
                    {v.visitDate ? shortDateFmt.format(v.visitDate) : 'No date'}
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {selected && (
        <SiteVisitDetail
          key={selected.id}
          visit={selected}
          canDelete={isAdmin}
          onClose={() => setSelectedId('')}
        />
      )}
    </div>
  );
}
