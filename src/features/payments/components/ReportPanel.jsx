import { useMemo, useState } from 'react';

import { inrFmt, shortDateFmt } from '@/theme/quotationTokens';
import {
  customerRows, downloadCsv, downloadCustomersCsv, fromIso, isoDay, layoutKey, layoutsOf, sumOf,
} from '@/utils/payment';
import { printCustomerReport, printReport } from '@/utils/paymentHtml';
import CustomerTable from './CustomerTable';
import PaymentTable from './PaymentTable';

const rangeOf = (preset) => {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const today = isoDay(now);
  return {
    today: [today, today],
    month: [isoDay(new Date(y, m, 1)), today],
    last: [isoDay(new Date(y, m - 1, 1)), isoDay(new Date(y, m, 0))],
    all: ['', ''],
  }[preset];
};

const PRESETS = [['today', 'Today'], ['month', 'This month'], ['last', 'Last month'], ['all', 'All time']];
const TITLES = {
  cash: 'Cash payments', online: 'Online payments', all: 'All payments', customers: 'Customer report',
};

export default function ReportPanel({ payments, accounts, onOpen }) {
  const [channel, setChannel] = useState('cash');
  const [layout, setLayout] = useState('all');
  const [preset, setPreset] = useState('month');
  const [[from, to], setRange] = useState(() => rangeOf('month'));
  const [unpaid, setUnpaid] = useState(false);
  const [err, setErr] = useState('');

  const layouts = useMemo(() => layoutsOf([...accounts, ...payments]), [accounts, payments]);

  // Date and layout first: the three totals describe the same period.
  const inScope = useMemo(() => payments.filter((p) => {
    const d = isoDay(p.paidOn);
    return (!from || d >= from) && (!to || (d && d <= to))
      && (layout === 'all' || layoutKey(p.projectName) === layout);
  }), [payments, from, to, layout]);

  const lists = useMemo(() => ({
    cash: inScope.filter((p) => p.channel === 'cash'),
    online: inScope.filter((p) => p.channel !== 'cash'),
    all: inScope,
  }), [inScope]);

  const everyone = useMemo(() => customerRows(
    accounts.filter((a) => layout === 'all' || layoutKey(a.projectName) === layout),
    inScope,
  ), [accounts, inScope, layout]);
  const payers = useMemo(() => everyone.filter((r) => r.count > 0), [everyone]);

  const byCustomer = channel === 'customers';
  const list = byCustomer ? (unpaid ? everyone : payers) : lists[channel];

  const pickPreset = (k) => { setPreset(k); setRange(rangeOf(k)); };
  const pickDate = (i) => (e) => {
    setPreset('');
    setRange((r) => (i === 0 ? [e.target.value, r[1]] : [r[0], e.target.value]));
  };

  const day = (s) => shortDateFmt.format(fromIso(s));
  let period = 'All time';
  if (from && to) period = from === to ? day(from) : `${day(from)} to ${day(to)}`;
  else if (from) period = `From ${day(from)}`;
  else if (to) period = `Up to ${day(to)}`;

  const print = async () => {
    setErr('');
    try {
      const ok = await (byCustomer ? printCustomerReport : printReport)(list, {
        title: TITLES[channel],
        period,
        layout: layouts.find((l) => l.key === layout)?.name || 'All layouts',
      });
      if (!ok) setErr('The print window was blocked. Allow pop-ups for this site.');
    } catch (e) {
      setErr(e?.message || 'Could not open the report.');
    }
  };

  const csv = () => (byCustomer ? downloadCustomersCsv : downloadCsv)(`${channel}-payments-${from || 'start'}-to-${to || isoDay(new Date())}.csv`, list);

  return (
    <>
      <div className="pm-card">
        <div className="pm-presets" role="group" aria-label="Period">
          {PRESETS.map(([k, label]) => (
            <button type="button" key={k} aria-pressed={preset === k} onClick={() => pickPreset(k)}>{label}</button>
          ))}
        </div>
        <div className="pm-filters">
          <label className="pm-field">
            <span>From</span>
            <input type="date" value={from} max={to || undefined} onChange={pickDate(0)} />
          </label>
          <label className="pm-field">
            <span>To</span>
            <input type="date" value={to} min={from || undefined} onChange={pickDate(1)} />
          </label>
          <label className="pm-field">
            <span>Layout</span>
            <select value={layout} onChange={(e) => setLayout(e.target.value)}>
              <option value="all">All layouts</option>
              {layouts.map((l) => <option key={l.key} value={l.key}>{l.name}</option>)}
            </select>
          </label>
        </div>
      </div>

      {/* The totals are also the switch between the separate lists. */}
      <div className="pm-totals" role="group" aria-label="Report">
        {['cash', 'online', 'all'].map((k) => (
          <button
            type="button"
            key={k}
            className={`pm-total pm-total--${k}`}
            aria-pressed={channel === k}
            onClick={() => setChannel(k)}
          >
            <span>{TITLES[k]}</span>
            <strong>{inrFmt.format(sumOf(lists[k]))}</strong>
            <small>{lists[k].length} payment{lists[k].length === 1 ? '' : 's'}</small>
          </button>
        ))}
        <button
          type="button"
          className="pm-total pm-total--customers"
          aria-pressed={byCustomer}
          onClick={() => setChannel('customers')}
        >
          <span>Customer report</span>
          <strong>{payers.length}</strong>
          <small>paid in this period</small>
        </button>
      </div>

      <section className="pm-card">
        <div className="pm-account-head">
          <div>
            <h3>{TITLES[channel]}</h3>
            <p>{period}</p>
          </div>
          <div className="pm-row">
            <button type="button" className="pm-btn" onClick={csv} disabled={list.length === 0}>Excel (CSV)</button>
            <button type="button" className="pm-btn pm-btn--main" onClick={print} disabled={list.length === 0}>Print / PDF</button>
          </div>
        </div>
        {err && <div className="pm-error" role="alert">{err}</div>}
        {byCustomer ? (
          <>
            <label className="pm-check">
              <input type="checkbox" checked={unpaid} onChange={(e) => setUnpaid(e.target.checked)} />
              Also show customers with no payment in this period
            </label>
            <CustomerTable rows={list} accounts={accounts} onOpen={onOpen} />
          </>
        ) : (
          <PaymentTable payments={list} empty="No payments in this period." />
        )}
      </section>
    </>
  );
}
