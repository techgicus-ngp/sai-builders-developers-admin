import { useEffect, useState } from 'react';
import {
  useLocation, useNavigate, useParams, useSearchParams,
} from 'react-router-dom';

import { useAuth } from '@/context/AuthContext';
import { getBooking } from '@/services/bookingService';
import { getQuotation } from '@/services/quotationService';
import { MONO } from '@/theme/quotationTokens';
import { userUid } from '@/utils/quote';
import BookingModal from './components/BookingModal';

/**
 * /bookings/new                  blank booking (or a plot passed in route state)
 * /bookings/new?quotation=<id>   new booking filled in from a saved quotation
 * /bookings/:id/edit             edit a saved booking
 */
export default function BookingFormPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const quotationId = id ? '' : params.get('quotation') || '';
  const navigate = useNavigate();
  const { state } = useLocation();
  const { user, isAdmin } = useAuth();

  const [record, setRecord] = useState(null);
  const [phase, setPhase] = useState(id || quotationId ? 'loading' : 'ready');
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!id && !quotationId) return undefined;
    const what = id ? 'booking' : 'quotation';
    let live = true;
    (id ? getBooking(id) : getQuotation(quotationId))
      .then((rec) => {
        if (!live) return;
        if (!rec) { setErr(`That ${what} no longer exists.`); setPhase('failed'); return; }
        const mine = rec.createdByUid === userUid(user);
        if (!mine && !isAdmin) { setErr(`This ${what} belongs to another employee.`); setPhase('failed'); return; }
        setRecord(rec);
        setPhase('ready');
      })
      .catch((e) => {
        if (!live) return;
        setErr(e?.message || `Could not load this ${what}.`);
        setPhase('failed');
      });
    return () => { live = false; };
  }, [id, quotationId, user, isAdmin]);

  const close = () => {
    if (window.history.length > 1) navigate(-1);
    else navigate('/bookings', { replace: true });
  };

  const saved = (rec) => {
    if (rec?.id) navigate(`/bookings/${rec.id}`, { replace: true });
    else close();
  };

  const shell = {
    position: 'fixed', inset: 0, background: '#f8efe0',
    display: 'grid', placeItems: 'center', padding: 24,
    fontFamily: MONO, fontSize: 13, color: '#7a655a', textAlign: 'center',
  };

  if (phase === 'loading') return <div style={shell}>Loading…</div>;

  if (phase === 'failed') {
    return (
      <div style={shell}>
        <div>
          <div style={{ color: '#c8102e', marginBottom: 14 }}>{err}</div>
          <button
            type="button"
            onClick={() => navigate('/bookings', { replace: true })}
            style={{
              padding: '11px 18px', borderRadius: 10, background: '#5c1a1f',
              border: 'none', color: '#ffffff',
              fontFamily: 'inherit', fontWeight: 600, fontSize: 13, cursor: 'pointer',
            }}
          >
            Back to bookings
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ position: 'fixed', inset: 0, background: '#f8efe0' }}>
      <BookingModal
        plot={state?.plot}
        projectName={state?.projectName || ''}
        rates={state?.rates || null}
        existing={id ? record : null}
        quotation={id ? null : record}
        user={user}
        onClose={close}
        onSaved={saved}
      />
    </div>
  );
}