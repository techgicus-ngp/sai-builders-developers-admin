import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import { useAuth } from '@/context/AuthContext';
import { getQuotation } from '@/services/quotationService';
import { MONO } from '@/theme/quotationTokens';
import { userUid } from '@/utils/quote';
import QuotationDetail from './components/QuotationDetail';

/**
 * /quotations/:id
 */
export default function QuotationDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();

  const [q, setQ] = useState(null);
  const [state, setState] = useState('loading');   // loading | ready | missing | denied | failed
  const [err, setErr] = useState('');

  useEffect(() => {
    let live = true;
    setState('loading');
    getQuotation(id)
      .then((rec) => {
        if (!live) return;
        if (!rec) { setState('missing'); return; }

        const mine = rec.createdByUid === userUid(user);
        if (!mine && !isAdmin) { setState('denied'); return; }

        setQ(rec);
        setState('ready');
      })
      .catch((e) => {
        if (!live) return;
        setErr(e?.message || 'Could not load this quotation.');
        setState('failed');
      });
    return () => { live = false; };
  }, [id, user, isAdmin]);

  const close = () => {
    if (window.history.length > 1) navigate(-1);
    else navigate('/quotations', { replace: true });
  };

  const shell = {
    position: 'fixed', inset: 0, background: '#f8efe0',
    display: 'grid', placeItems: 'center', padding: 24,
    fontFamily: MONO, fontSize: 13, color: '#7a655a', textAlign: 'center',
  };

  if (state === 'loading') return <div style={shell}>Loading quotation…</div>;

  if (state !== 'ready') {
    const message = {
      missing: 'That quotation no longer exists.',
      denied: 'This quotation belongs to another employee.',
      failed: err,
    }[state];

    return (
      <div style={shell}>
        <div>
          <div style={{ color: '#c8102e', marginBottom: 14, lineHeight: 1.6 }}>
            {message}
          </div>
          <button
            type="button"
            onClick={() => navigate('/quotations', { replace: true })}
            style={{
              padding: '11px 18px', borderRadius: 10, background: '#5c1a1f',
              border: 'none', color: '#ffffff',
              fontFamily: 'inherit', fontWeight: 600, fontSize: 13, cursor: 'pointer',
            }}
          >
            Quotations
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ position: 'fixed', inset: 0, background: '#f8efe0' }}>
      <QuotationDetail
        quotation={q}
        isAdmin={q.createdByUid === userUid(user) || isAdmin}
        onClose={close}
        onEdit={() => navigate(`/quotations/${id}/edit`)}
        onDeleted={() => navigate('/quotations', { replace: true })}
      />
    </div>
  );
}
