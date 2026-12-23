import { inrFmt } from '@/theme/quotationTokens';
import { customerTotals } from '@/utils/payment';

const Money = ({ label, value, tone = '' }) => (
  <td className={`pm-num ${tone}`} data-label={label}>
    {value === null ? '—' : inrFmt.format(value)}
  </td>
);

/** Every customer with cash, online and total received, and the balance due today. */
export default function CustomerTable({ rows, accounts, onOpen }) {
  if (rows.length === 0) return <div className="pm-empty">No customer paid in this period.</div>;

  const t = customerTotals(rows);
  const open = new Set(accounts.map((a) => a.id));

  return (
    <table className="pm-table pm-customers">
      <thead>
        <tr>
          <th>Customer</th>
          <th className="pm-num">Cash</th>
          <th className="pm-num">Online</th>
          <th className="pm-num">Total received</th>
          <th className="pm-num">Balance due today</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.id}>
            <td>
              {open.has(r.id) ? (
                <button type="button" className="pm-link" onClick={() => onOpen(r.id)}>
                  {r.customerName || 'Unnamed customer'}
                </button>
              ) : <strong>{r.customerName || 'Unnamed customer'}</strong>}
              <small>Plot {r.plotNumber || '—'}, {r.projectName}</small>
              {!open.has(r.id) && <small>Booking deleted</small>}
            </td>
            <Money label="Cash" value={r.cash} tone="is-cash" />
            <Money label="Online" value={r.online} tone="is-online" />
            <Money label="Total received" value={r.received} tone="pm-sum" />
            <Money label="Balance due today" value={r.due} />
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <td>Total ({rows.length})</td>
          <Money label="Cash" value={t.cash} />
          <Money label="Online" value={t.online} />
          <Money label="Total received" value={t.received} />
          <Money label="Balance due today" value={t.due} />
        </tr>
      </tfoot>
    </table>
  );
}
