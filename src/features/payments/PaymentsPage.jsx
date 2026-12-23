import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { useAuth } from '@/context/AuthContext';
import { watchEmployeeBookings } from '@/services/bookingService';
import { watchPayments } from '@/services/paymentService';
import { MONO, SANS } from '@/theme/quotationTokens';
import { money, sumOf } from '@/utils/payment';
import { userUid } from '@/utils/quote';
import CollectPanel from './components//CollectPanel';
import ReportPanel from './components/ReportPanel';
import '@/styles/payments.css';

const message = (what, e) => (e?.code === 'permission-denied'
  ? `Firestore refused to read ${what}. Check firestore.rules.`
  : e?.message || `Could not load ${what}.`);

/**
 * /payments                 collect payments against booked plots
 * /payments?booking=<id>    the same, opened on one booking
 * /payments?view=reports    cash and online reports
 */
export default function PaymentsPage() {
  const { user, isAdmin } = useAuth();
  const uid = userUid(user);
  const [params, setParams] = useSearchParams();

  const [bookings, setBookings] = useState(null);
  const [payments, setPayments] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!uid) {
      setErr('Not signed in.');
      return undefined;
    }
    setErr('');
    setBookings(null);
    setPayments(null);
    const fail = (what) => (e) => {
      console.error(`[${what}]`, e);
      setErr(message(what, e));
    };
    const stopBookings = watchEmployeeBookings(uid, setBookings, fail('bookings'), { isAdmin });
    const stopPayments = watchPayments(uid, setPayments, fail('payments'), { isAdmin });
    return () => { stopBookings(); stopPayments(); };
  }, [uid, isAdmin]);

  /** Every booking with its payments, amount paid and balance due. */
  const accounts = useMemo(() => {
    if (!bookings || !payments) return [];
    const byBooking = new Map();
    payments.forEach((p) => {
      if (!byBooking.has(p.bookingId)) byBooking.set(p.bookingId, []);
      byBooking.get(p.bookingId).push(p);
    });
    return bookings.map((b) => {
      const list = byBooking.get(b.id) || [];
      const total = money(b.finalTotalAmount);
      const paid = sumOf(list);
      return { ...b, payments: list, total, paid, due: money(total - paid) };
    });
  }, [bookings, payments]);

  const reports = params.get('view') === 'reports';
  const loading = !err && (!bookings || !payments);

  return (
    <div className="pm-page" style={{ '--pm-sans': SANS, '--pm-mono': MONO }}>
      <div className="pm-wrap">
        <header className="pm-head">
          <h1>Payments</h1>
          <nav className="pm-tabs" aria-label="Payments view">
            <button type="button" aria-pressed={!reports} onClick={() => setParams({})}>
              Collect payment
            </button>
            <button type="button" aria-pressed={reports} onClick={() => setParams({ view: 'reports' })}>
              Reports
            </button>
          </nav>
        </header>

        {err && <div className="pm-error" role="alert">{err}</div>}
        {loading && <div className="pm-empty">Loading payments…</div>}

        {!err && !loading && (reports ? (
          <ReportPanel
            payments={payments}
            accounts={accounts}
            onOpen={(id) => setParams({ booking: id })}
          />
        ) : (
          <CollectPanel
            accounts={accounts}
            selectedId={params.get('booking') || ''}
            onSelect={(id) => setParams(id ? { booking: id } : {})}
            user={user}
            isAdmin={isAdmin}
          />
        ))}
      </div>
    </div>
  );
}