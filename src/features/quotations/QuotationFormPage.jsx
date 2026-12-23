import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';

import { useAuth } from '@/context/AuthContext';
import { getQuotation } from '@/services/quotationService';
import { MONO } from '@/theme/quotationTokens';
import { userUid } from '@/utils/quote';
import QuotationModal from './components/QuotationModal';

/**
 * /quotations/new and /quotations/:id/edit
 */
export default function QuotationFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { state } = useLocation();
  const { user, isAdmin } = useAuth();

  const [existing, setExisting] = useState(null);
  const [phase, setPhase] = useState(id ? 'loading' : 'ready');
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!id) return undefined;
    let live = true;
    getQuotation(id)
      .then((rec) => {
        if (!live) return;
        if (!rec) { setErr('That quotation no longer exists.'); setPhase('failed'); return; }
        const mine = rec.createdByUid === userUid(user);
        if (!mine && !isAdmin) { setErr('This quotation belongs to another employee.'); setPhase('failed'); return; }
        setExisting(rec);
        setPhase('ready');
      })
      .catch((e) => {
        if (!live) return;
        setErr(e?.message || 'Could not load this quotation.');
        setPhase('failed');
      });
    return () => { live = false; };
  }, [id, user, isAdmin]);

  const close = () => {
    if (window.history.length > 1) navigate(-1);
    else navigate('/quotations', { replace: true });
  };

  const saved = (rec) => {
    if (rec?.id) navigate(`/quotations/${rec.id}`, { replace: true });
    else close();
  };

  const shell = {
    position: 'fixed', inset: 0, background: '#f8efe0',
    display: 'grid', placeItems: 'center', padding: 24,
    fontFamily: MONO, fontSize: 13, color: '#7a655a', textAlign: 'center',
  };

  if (phase === 'loading') return <div style={shell}>Loading quotation…</div>;

  if (phase === 'failed') {
    return (
      <div style={shell}>
        <div>
          <div style={{ color: '#c8102e', marginBottom: 14 }}>{err}</div>
          <button
            type="button"
            onClick={() => navigate('/quotations', { replace: true })}
            style={{
              padding: '11px 18px', borderRadius: 10, background: '#5c1a1f',
              border: 'none', color: '#ffffff',
              fontFamily: 'inherit', fontWeight: 600, fontSize: 13, cursor: 'pointer',
            }}
          >
            Back to quotations
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ position: 'fixed', inset: 0, background: '#f8efe0' }}>
      <QuotationModal
        plot={state?.plot}
        projectName={state?.projectName || ''}
        rates={state?.rates || null}
        existing={existing}
        user={user}
        onClose={close}
        onSaved={saved}
      />
    </div>
  );
}
