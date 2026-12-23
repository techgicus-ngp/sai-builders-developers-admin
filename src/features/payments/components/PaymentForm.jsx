import { useRef, useState } from 'react';

import { addPayment } from '@/services/paymentService';
import { inrFmt } from '@/theme/quotationTokens';
import {
  MODES, fromIso, isoDay, modeOf, money,
} from '@/utils/payment';
import { userUid } from '@/utils/quote';

const blank = () => ({
  amount: '', mode: 'Cash', reference: '', remark: '', paidOn: isoDay(new Date()),
});

export default function PaymentForm({ account: a, user }) {
  const [f, setF] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState('');
  const sending = useRef(false);

  const mode = modeOf(f.mode);
  const set = (k) => (e) => { setDone(''); setF((s) => ({ ...s, [k]: e.target.value })); };

  // Shortcuts that fill the amount and remark: the stage now pending, or everything.
  const booking = money(a.bookingAmount);
  const upToDown = money(booking + (Number(a.downPayment) || 0));
  const quick = [
    a.paid < booking
      ? ['Booking amount', booking - a.paid]
      : ['Down payment', upToDown - a.paid],
    ['Full balance', a.due],
  ].filter(([, value]) => money(value) > 0 && money(value) <= a.due);

  const submit = async (e) => {
    e.preventDefault();
    if (sending.current) return;
    setDone('');

    const amount = money(f.amount);
    const paidOn = fromIso(f.paidOn);
    if (!(amount > 0)) { setErr('Enter the amount received.'); return; }
    if (amount > a.due) {
      setErr(`This is more than the balance due (${inrFmt.format(Math.max(0, a.due))}). If the price changed, edit the booking first.`);
      return;
    }
    if (!paidOn || f.paidOn > isoDay(new Date())) { setErr('Choose a payment date up to today.'); return; }
    if (!userUid(user)) { setErr('Not signed in properly. Reload the page and sign in again.'); return; }

    setErr('');
    sending.current = true;
    setBusy(true);
    try {
      await addPayment({
        bookingId: a.id,
        bookingOwnerUid: a.createdByUid || '',
        customerName: a.customerName || '',
        mobileNumber: a.mobileNumber || '',
        projectName: a.projectName || '',
        plotNumber: a.plotNumber || '',
        amount,
        mode: mode.value,
        channel: mode.channel,
        reference: mode.ref ? f.reference.trim() : '',
        remark: f.remark.trim(),
        paidOn,
        createdByUid: userUid(user),
        createdByName: user?.name || user?.displayName || '',
      });
      setF(blank());
      setDone(`${inrFmt.format(amount)} recorded (${mode.value}).`);
    } catch (e2) {
      setErr(e2?.code === 'permission-denied'
        ? 'Firestore refused to save the payment. Check firestore.rules.'
        : e2?.message || 'Could not save the payment.');
    } finally {
      sending.current = false;
      setBusy(false);
    }
  };

  return (
    <form className="pm-card pm-form" onSubmit={submit} noValidate>
      <h3>Add payment</h3>

      <label className="pm-field">
        <span>Amount received (₹)</span>
        <input
          className="pm-amount"
          name="amount"
          type="number"
          inputMode="decimal"
          min="0"
          step="0.01"
          value={f.amount}
          onChange={set('amount')}
          placeholder="0"
        />
      </label>
      {quick.length > 0 && (
        <div className="pm-quick">
          {quick.map(([label, value]) => (
            <button
              type="button"
              key={label}
              onClick={() => { setDone(''); setErr(''); setF((s) => ({ ...s, amount: String(money(value)), remark: s.remark || label })); }}
            >
              {label} {inrFmt.format(value)}
            </button>
          ))}
        </div>
      )}

      <fieldset className="pm-modes">
        <legend>Payment mode</legend>
        {MODES.map((m) => (
          <label key={m.value}>
            <input
              type="radio"
              name="mode"
              value={m.value}
              checked={f.mode === m.value}
              onChange={set('mode')}
            />
            <span>{m.value}</span>
          </label>
        ))}
      </fieldset>

      {mode.ref && (
        <label className="pm-field">
          <span>{mode.ref} (optional)</span>
          <input name="reference" value={f.reference} onChange={set('reference')} autoComplete="off" />
        </label>
      )}

      <label className="pm-field">
        <span>Payment date</span>
        <input name="paidOn" type="date" max={isoDay(new Date())} value={f.paidOn} onChange={set('paidOn')} />
      </label>

      <label className="pm-field">
        <span>Remark (optional)</span>
        <textarea name="remark" rows={2} value={f.remark} onChange={set('remark')} />
      </label>

      {err && <div className="pm-error" role="alert">{err}</div>}
      {done && <div className="pm-done" role="status">{done}</div>}

      <button type="submit" className="pm-btn pm-btn--main" disabled={busy}>
        {busy ? 'Saving…' : 'Save payment'}
      </button>
    </form>
  );
}
