import { useMemo, useState } from 'react';

import { inrFmt } from '@/theme/quotationTokens';
import { byPlotNo, layoutKey, layoutsOf } from '@/utils/payment';
import BookingAccount from './BookingAccount';

const percent = (a) => (a.total > 0 ? Math.min(100, Math.round((a.paid / a.total) * 100)) : 0);

/** Pick a layout, then a booked plot; the list below narrows as you go. */
export default function CollectPanel({
  accounts, selectedId, onSelect, user, isAdmin,
}) {
  const selected = accounts.find((a) => a.id === selectedId) || null;
  const [layout, setLayout] = useState('all');
  const [term, setTerm] = useState('');

  const layouts = useMemo(() => layoutsOf(accounts), [accounts]);
  const activeLayout = selected ? layoutKey(selected.projectName) : layout;

  const inLayout = useMemo(() => accounts
    .filter((a) => activeLayout === 'all' || layoutKey(a.projectName) === activeLayout)
    .sort((a, b) => String(a.projectName).localeCompare(String(b.projectName)) || byPlotNo(a, b)),
  [accounts, activeLayout]);

  const visible = useMemo(() => {
    const t = term.trim().toLowerCase();
    if (!t) return inLayout;
    return inLayout.filter((a) => [a.customerName, a.mobileNumber, a.plotNumber]
      .some((v) => String(v || '').toLowerCase().includes(t)));
  }, [inLayout, term]);

  const changeLayout = (e) => {
    setLayout(e.target.value);
    if (selected) onSelect('');
  };

  const changePlot = (e) => {
    setLayout(activeLayout);
    onSelect(e.target.value);
  };

  if (accounts.length === 0) {
    return <div className="pm-empty">No booked plots yet. Save a booking first, then collect its payments here.</div>;
  }

  return (
    <>
      <div className="pm-card pm-filters">
        <label className="pm-field">
          <span>Layout</span>
          <select value={activeLayout} onChange={changeLayout}>
            <option value="all">All layouts</option>
            {layouts.map((l) => <option key={l.key} value={l.key}>{l.name}</option>)}
          </select>
        </label>
        <label className="pm-field">
          <span>Booked plot</span>
          <select value={selected?.id || ''} onChange={changePlot}>
            <option value="">Choose a plot ({inLayout.length})</option>
            {inLayout.map((a) => (
              <option key={a.id} value={a.id}>
                {`Plot ${a.plotNumber || '—'} · ${a.customerName || 'Unnamed customer'}${activeLayout === 'all' ? ` · ${a.projectName}` : ''}`}
              </option>
            ))}
          </select>
        </label>
        {!selected && (
          <label className="pm-field">
            <span>Search</span>
            <input
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              placeholder="Customer, mobile or plot"
            />
          </label>
        )}
      </div>

      {selected ? (
        <BookingAccount
          key={selected.id}
          account={selected}
          user={user}
          isAdmin={isAdmin}
          onBack={() => { setLayout(activeLayout); onSelect(''); }}
        />
      ) : (
        <>
          {visible.length === 0 && <div className="pm-empty">No booked plot matches.</div>}
          <div className="pm-list">
            {visible.map((a) => (
              <button type="button" key={a.id} className="pm-plot" onClick={() => onSelect(a.id)}>
                <span className="pm-plot-no">{a.plotNumber || '—'}</span>
                <span className="pm-plot-who">
                  <strong>{a.customerName || 'Unnamed customer'}</strong>
                  <small>{a.projectName}</small>
                </span>
                <span className="pm-plot-bar">
                  <span className="pm-bar"><i style={{ width: `${percent(a)}%` }} /></span>
                  <small>{inrFmt.format(a.paid)} paid of {inrFmt.format(a.total)}</small>
                </span>
                <span className={`pm-plot-due${a.due <= 0 ? ' is-clear' : ''}`}>
                  {a.due > 0 ? <><small>Due</small>{inrFmt.format(a.due)}</> : 'Fully paid'}
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </>
  );
}
