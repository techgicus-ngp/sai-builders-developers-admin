import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { useAuth } from '@/context/AuthContext';
import { SANS } from '@/theme/quotationTokens';
import { userUid } from '@/utils/quote';
import QuotationsList from './components/QuotationsList';
import QuotationDetail from './components/QuotationDetail';

class DetailBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('[quotation detail crashed]', error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 2000, background: 'rgba(0,0,0,0.85)',
          color: '#E68A72', padding: 24, fontFamily: 'monospace', fontSize: 13,
          lineHeight: 1.7, overflow: 'auto',
        }}>
          Detail crashed: {String(this.state.error.message || this.state.error)}
          <br /><br />
          <button type="button" onClick={this.props.onClose}>Close</button>
        </div>
      );
    }
    return this.props.children;
  }
}

const OWNER_FIELDS = [
  'createdByUid', 'created_by_uid', 'createdBy', 'employeeId',
  'employeeUid', 'userId', 'uid',
];

const ownerMatches = (q, uid) =>
  !!q && !!uid
  && OWNER_FIELDS.some((f) => q[f] != null && String(q[f]) === String(uid));

/** Admins see every quotation; employees / guests see only their own. */
export default function QuotationListPage() {
  const { user, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [selected, setSelected] = useState(null);

  const canCreate = user?.role !== 'guest';
  const canDelete = isAdmin || ownerMatches(selected, userUid(user));

  return (
    <div style={{
      minHeight: '100%', background: '#f8efe0', color: '#3a2418',
      padding: '22px 18px 60px', boxSizing: 'border-box',
    }}>
      <div style={{ maxWidth: 720, margin: '0 auto' }}>
        <div style={{
          display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 18,
        }}>
          <div style={{ flex: 1, minWidth: 0 }}>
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
              Quotations
            </h1>
          </div>

          {canCreate && (
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                onClick={() => navigate('/quotations/new')}
                style={{
                  padding: '10px 18px', borderRadius: 10, border: 'none',
                  background: '#5c1a1f', color: '#ffffff', fontWeight: 600,
                  fontFamily: 'inherit', fontSize: 13, cursor: 'pointer',
                }}
              >
                + New quotation
              </button>
            </div>
          )}
        </div>

        <QuotationsList user={user} onOpen={(q) => setSelected(q)} />
      </div>

      {selected && (
        <DetailBoundary onClose={() => setSelected(null)}>
          <QuotationDetail
            quotation={selected}
            isAdmin={canDelete}
            onClose={() => setSelected(null)}
            onEdit={(q) => navigate(`/quotations/${q.id}/edit`)}
            onDeleted={() => setSelected(null)}
          />
        </DetailBoundary>
      )}
    </div>
  );
}
