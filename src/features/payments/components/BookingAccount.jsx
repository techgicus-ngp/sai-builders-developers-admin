import { useState } from 'react';

import { deletePayment } from '@/services/paymentService';
import { inrFmt } from '@/theme/quotationTokens';
import { printReceipt } from '@/utils/paymentHtml';
import PaymentForm from './PaymentForm';
import PaymentTable from './PaymentTable';

/** One booking: what is paid, what is due, a new payment, and the history. */
export default function BookingAccount({
  account: a, user, isAdmin, onBack,
}) {
  const [err, setErr] = useState('');
  const pct = a.total > 0 ? Math.min(100, Math.round((a.paid / a.total) * 100)) : 0;

  const receipt = async (p) => {
    setErr('');
    try {
      const ok = await printReceipt(p, { total: a.total, paidTillNow: a.paid, due: a.due });
      if (!ok) setErr('The print window was blocked. Allow pop-ups for this site.');
    } catch (e) {
      setErr(e?.message || 'Could not open the receipt.');
    }
  };

  const remove = async (p) => {
    setErr('');
    try {
      await deletePayment(p.id);
    } catch (e) {
      setErr(e?.message || 'Could not delete this payment.');
    }
  };

  return (
    <>
      <section className="pm-card">
        <div className="pm-account-head">
          <div>
            <h2>{a.customerName || 'Unnamed customer'}</h2>
            <p>
              Plot {a.plotNumber || '—'}, {a.projectName}
              {a.mobileNumber && <> · <a href={`tel:${a.mobileNumber}`}>{a.mobileNumber}</a></>}
            </p>
          </div>
          <button type="button" className="pm-btn" onClick={onBack}>All plots</button>
        </div>
        <dl className="pm-figures">
          <div><dt>Booking total</dt><dd>{inrFmt.format(a.total)}</dd></div>
          <div><dt>Paid</dt><dd className="is-paid">{inrFmt.format(a.paid)}</dd></div>
          <div>
            <dt>{a.due < 0 ? 'Paid extra' : 'Balance due'}</dt>
            <dd className="is-due">{inrFmt.format(Math.abs(a.due))}</dd>
          </div>
        </dl>
        <div className="pm-bar pm-bar--big" role="img" aria-label={`${pct}% paid`}>
          <i style={{ width: `${pct}%` }} />
        </div>
      </section>

      <div className="pm-split">
        <PaymentForm account={a} user={user} />
        <section className="pm-card">
          <h3>Payment history</h3>
          {err && <div className="pm-error" role="alert">{err}</div>}
          <PaymentTable
            payments={a.payments}
            compact
            empty="No payments recorded for this plot yet."
            onReceipt={receipt}
            onDelete={isAdmin ? remove : null}
          />
        </section>
      </div>
    </>
  );
}
