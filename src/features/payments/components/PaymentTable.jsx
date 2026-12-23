import { useState } from 'react';

import { inrFmt, shortDateFmt } from '@/theme/quotationTokens';

/** A table on wide screens, stacked rows on a phone. `compact` hides the customer. */
export default function PaymentTable({
  payments, compact = false, empty, onReceipt, onDelete,
}) {
  const [confirmId, setConfirmId] = useState('');
  const [busyId, setBusyId] = useState('');

  if (payments.length === 0) return <div className="pm-empty">{empty}</div>;

  const remove = async (p) => {
    if (confirmId !== p.id) { setConfirmId(p.id); return; }
    setBusyId(p.id);
    await onDelete(p);
    setBusyId('');
    setConfirmId('');
  };

  return (
    <table className="pm-table">
      <thead>
        <tr>
          <th>Date</th>
          {!compact && <th>Customer</th>}
          <th>Mode</th>
          <th>Remark</th>
          <th className="pm-num">Amount</th>
          {(onReceipt || onDelete) && <th aria-label="Actions" />}
        </tr>
      </thead>
      <tbody>
        {payments.map((p) => (
          <tr key={p.id}>
            <td className="pm-date">{p.paidOn ? shortDateFmt.format(p.paidOn) : '—'}</td>
            {!compact && (
              <td className="pm-who">
                <strong>{p.customerName}</strong>
                <small>Plot {p.plotNumber}, {p.projectName}</small>
              </td>
            )}
            <td>
              <span className={`pm-mode pm-mode--${p.channel}`}>{p.mode}</span>
              {p.reference && <small>{p.reference}</small>}
            </td>
            <td className="pm-remark">
              {p.remark || '—'}
              {p.createdByName && <small>by {p.createdByName}</small>}
            </td>
            <td className="pm-num pm-sum">{inrFmt.format(p.amount)}</td>
            {(onReceipt || onDelete) && (
              <td className="pm-acts">
                {onReceipt && <button type="button" onClick={() => onReceipt(p)}>Receipt</button>}
                {onDelete && (
                  <button type="button" className="is-danger" disabled={busyId === p.id} onClick={() => remove(p)}>
                    {confirmId === p.id ? 'Confirm delete' : 'Delete'}
                  </button>
                )}
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
