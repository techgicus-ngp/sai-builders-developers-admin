import {
  useEffect, useId, useMemo, useRef, useState,
} from 'react';
import Eyebrow from '@/components/ui/Eyebrow';
import { MONO, SANS, SQFT, inr } from '@/theme/quotationTokens';
import {
  derive, emptyForm, toDoc, toForm, userUid,
} from '@/utils/quote';
import { createQuotation, updateQuotation } from '@/services/quotationService';
import { printQuotation } from '@/utils/quotationHtml';
import LayoutPlotPicker from './LayoutPlotPicker';
import '@/styles/Quotationmodal.css';

const GREEN = '#246b3b';
const GREEN_DIM = 'rgba(36, 107, 59, 0.45)';

function Field({
  label, name, value, onChange, type, mode, readOnly, autoComplete,
}) {
  return (
    <label className="qm-field">
      <Eyebrow style={{ marginBottom: 5 }}>{label}</Eyebrow>
      <input
        className={`qm-input${readOnly ? ' qm-input--readonly' : ''}`}
        name={name}
        value={value ?? ''}
        onChange={onChange}
        type={type}
        inputMode={mode}
        autoComplete={autoComplete}
        readOnly={readOnly}
      />
    </label>
  );
}

function Derived({
  label, name, active, displayValue, onChange, onRelease,
}) {
  return (
    <label className="qm-field">
      <span className="qm-field-label-row">
        <Eyebrow style={{ marginBottom: 0 }}>{label}</Eyebrow>
        <button
          type="button"
          onClick={onRelease}
          disabled={!active}
          title="Back to the calculated value"
          className={`qm-auto-toggle${active ? ' is-active' : ''}`}
        >
          {active ? '↺ auto' : 'auto'}
        </button>
      </span>
      <input
        className="qm-input qm-input--auto"
        name={name}
        type="number"
        inputMode="decimal"
        value={displayValue ?? ''}
        onChange={onChange}
      />
    </label>
  );
}

function ReadonlyAuto({ label, value, title }) {
  return (
    <label className="qm-field">
      <Eyebrow style={{ marginBottom: 5 }}>{label}</Eyebrow>
      <input
        className="qm-input qm-input--auto qm-input--dim"
        value={Number.isFinite(value) ? Math.round(value) : ''}
        readOnly
        title={title}
      />
    </label>
  );
}

function Section({ title, children }) {
  return (
    <div className="qm-section">
      <div className="qm-section-title">{title}</div>
      {children}
    </div>
  );
}

const toDateValue = (v) => {
  if (!v) return '';
  if (typeof v === 'string') {
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
    if (/^\d{4}-\d{2}-\d{2}T/.test(v)) return v.slice(0, 10);
    const dmy = v.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/);
    if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
  }
  const d = typeof v?.toDate === 'function' ? v.toDate() : new Date(v);
  if (Number.isNaN(d.getTime())) return '';
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

function DateField({
  label, name, value, onChange,
}) {
  const ref = useRef(null);
  const id = useId();

  const open = () => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    if (typeof el.showPicker !== 'function') return;
    try {
      el.showPicker();
    } catch {
      /* not a direct enough gesture, or already open */
    }
  };

  return (
    <div className="qm-field">
      <label htmlFor={id}>
        <Eyebrow style={{ marginBottom: 5 }}>{label}</Eyebrow>
      </label>
      <span className="qm-date-wrap">
        <input
          ref={ref}
          id={id}
          className="qm-input qm-input--date"
          type="date"
          name={name}
          value={toDateValue(value)}
          onChange={onChange}
          onClick={open}
        />
      </span>
    </div>
  );
}

export default function QuotationModal({
  plot, user, existing, map, projectName = '', rates = null, onClose, onSaved,
}) {
  const areaSqft = plot ? Math.round(plot.areaSqFt ?? (plot.area || 0) * SQFT) : 0;
  const plotNo = plot?.plotNo || plot?.name || '';
  const project = (projectName || map?.name || '').trim();

  const initialRate = (() => {
    if (!plot) return '';
    if (plot.price > 0 && areaSqft > 0) return String(Math.round(plot.price / areaSqft));
    const r = rates?.[plot.category] ?? map?.categoryRates?.[plot.category] ?? 0;
    return r > 0 ? String(Math.round(r)) : '';
  })();

  const [pickedPlot, setPickedPlot] = useState(() => (
    plot ? { mapName: project, plot: { ...plot, plotNo, areaSqFt: areaSqft }, rates: rates ?? map?.categoryRates ?? {} } : null
  ));

  const [f, setF] = useState(() => (existing
    ? toForm(existing)
    : { ...emptyForm({ plotNo, areaSqft, projectName: project }), ratePerSqFt: initialRate }));
  const [saveState, setSaveState] = useState('idle');   // idle|saving|saved|failed
  const [err, setErr] = useState('');

  const isPlotLocked = !!pickedPlot;

  const d = useMemo(() => derive(f), [f]);
  const dialogRef = useRef(null);

  const projectTouched = useRef(false);

  useEffect(() => {
    const name = project;
    if (!name || projectTouched.current) return;
    setF((s) => {
      if (s.projectName && s.projectName.trim()) return s;
      return { ...s, projectName: name };
    });
  }, [project]);

  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;

    const getFocusable = () => Array.from(
      dialog.querySelectorAll(
        'input:not([disabled]), textarea:not([disabled]), select:not([disabled]), '
        + 'button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    );

    getFocusable()[0]?.focus();

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const list = getFocusable();
      if (list.length === 0) return;
      const first = list[0];
      const last = list[list.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    dialog.addEventListener('keydown', onKeyDown);
    return () => dialog.removeEventListener('keydown', onKeyDown);
  }, []);

  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));
  const setOverride = (k, flag) => (e) => setF((s) => ({
    ...s, [k]: e.target.value, [flag]: true,
  }));
  const release = (flag) => () => setF((s) => ({ ...s, [flag]: false }));

  const handleSelectPlot = (hit) => {
    const sq = Math.round(hit.plot.areaSqFt ?? (hit.plot.area || 0) * SQFT);
    const pNo = hit.plot.plotNo || hit.plot.name || '';
    const autoRate = hit.plot.price > 0 && sq > 0
      ? Math.round(hit.plot.price / sq)
      : Math.round(hit.rates?.[hit.plot.category] ?? 0);

    projectTouched.current = true;
    setPickedPlot(hit);
    setF((s) => ({
      ...s,
      projectName: hit.mapName || s.projectName,
      plotNumber: pNo,
      plotSize: sq ? String(sq) : '',
      ratePerSqFt: autoRate > 0 ? String(autoRate) : s.ratePerSqFt,
      totalEdited: false,
      downPaymentEdited: false,
      adminEdited: false,
    }));
  };

  const handleClearPlot = () => {
    setPickedPlot(null);
  };

  const save = async () => {
    if (!(f.customerName || '').trim()) {
      setErr('Customer name is required.');
      return;
    }
    if (!userUid(user)) {
      setErr('Not signed in properly — reload the page and sign in before saving.');
      return;
    }
    setErr('');
    setSaveState('saving');

    const data = toDoc(f, d, user);
    data.mobileNumber = (data.mobileNumber || '').trim();
    data.address = (data.address || '').trim();

    if (existing) {
      data.createdByUid = existing.createdByUid || data.createdByUid;
      data.createdByName = existing.createdByName || data.createdByName;
    }

    try {
      const id = existing?.id
        ? (await updateQuotation(existing.id, data), existing.id)
        : await createQuotation(data);
      setSaveState('saved');
      if (onSaved) onSaved({ ...data, id });
      setTimeout(() => setSaveState('idle'), 1600);
    } catch (e) {
      setSaveState('failed');
      setErr(e?.message || 'Firestore refused the write.');
    }
  };

  const print = () => {
    const ok = printQuotation({
      ...toDoc(f, d, user),
      id: existing?.id,
      stampDutyPercent: d.stampDutyPercent,
    });
    if (!ok) setErr('The print window was blocked. Allow pop-ups for this site.');
  };

  const lines = [
    ['Total plot amount', d.total],
    ['Agreement amount (20%)', d.agreement],
    ['Booking amount', d.booking],
    ['Down payment', d.down],
    ['Balance amount', d.balance],
    [`Stamp duty (${Math.round(d.stampDutyPercent)}%)`, d.stampDuty],
    ['Registration', d.registration],
    ['Admin total', d.adminTotal],
  ];

  const saveLabel = {
    idle: existing ? 'Update quotation' : 'Save quotation',
    saving: 'Saving…', saved: 'Saved', failed: 'Try again',
  }[saveState];

  return (
    <div
      onClick={onClose}
      role="presentation"
      className="qm-overlay"
    >
      <div
        ref={dialogRef}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={`Quotation for plot ${f.plotNumber}`}
        className="qm-dialog"
        style={{
          '--qm-accent': '#5c1a1f',
          '--qm-hair': 'rgba(90, 62, 27, 0.16)',
          '--qm-panel': '#ffffff',
          '--qm-mono': MONO,
          '--qm-sans': SANS,
          '--qm-green': GREEN,
          '--qm-green-dim': GREEN_DIM,
        }}
      >
        <Eyebrow>Quotation</Eyebrow>
        <div className="qm-title">
          PLOT {f.plotNumber || '—'}
          {f.plotSize ? ` · ${Number(f.plotSize).toLocaleString('en-IN')} SQ FT` : ''}
        </div>

        <div className="qm-total">
          <span className="qm-total-label">Final total</span>
          <span className="qm-total-value">{inr(d.finalTotal)}</span>
        </div>

        <Section title="Find plot">
          <LayoutPlotPicker
            selected={pickedPlot}
            onSelect={handleSelectPlot}
            onClear={handleClearPlot}
          />
        </Section>

        <Section title="Customer">
          <div className="qm-grid">
            <Field
              label="Full name"
              name="customerName"
              value={f.customerName}
              onChange={set('customerName')}
              autoComplete="name"
            />
            <Field
              label="Mobile number (optional)"
              name="mobileNumber"
              value={f.mobileNumber}
              onChange={set('mobileNumber')}
              type="tel"
              mode="numeric"
              autoComplete="tel"
            />
          </div>
          <label className="qm-field" style={{ marginTop: 10 }}>
            <Eyebrow style={{ marginBottom: 5 }}>Address (optional)</Eyebrow>
            <textarea
              className="qm-input qm-textarea"
              name="address"
              autoComplete="street-address"
              value={f.address ?? ''}
              onChange={set('address')}
            />
          </label>
        </Section>

        <Section title="Project">
          <div className="qm-grid">
            <Field
              label="Project name"
              name="projectName"
              value={f.projectName}
              onChange={(e) => {
                projectTouched.current = true;
                set('projectName')(e);
              }}
            />
            <Field
              label="Plot number"
              name="plotNumber"
              value={f.plotNumber}
              onChange={set('plotNumber')}
              readOnly={isPlotLocked}
            />
            <DateField
              label="Quotation date"
              name="quotationDate"
              value={f.quotationDate}
              onChange={set('quotationDate')}
            />
          </div>
        </Section>

        <Section title="Plot amount">
          <div className="qm-grid">
            <Field
              label="Plot size (sq ft)"
              name="plotSize"
              value={f.plotSize}
              onChange={set('plotSize')}
              type="number"
              mode="decimal"
              readOnly={isPlotLocked}
            />
            <Field
              label="Rate / sq ft"
              name="ratePerSqFt"
              value={f.ratePerSqFt}
              onChange={set('ratePerSqFt')}
              type="number"
              mode="decimal"
            />
            <Derived
              label="Total plot amount"
              name="totalPlotAmount"
              active={f.totalEdited}
              displayValue={f.totalEdited ? f.totalPlotAmount : Math.round(d.total)}
              onChange={setOverride('totalPlotAmount', 'totalEdited')}
              onRelease={release('totalEdited')}
            />
            <ReadonlyAuto label="Agreement amount (20%)" value={d.agreement} />
            <Field
              label="Booking amount"
              name="bookingAmount"
              value={f.bookingAmount}
              onChange={set('bookingAmount')}
              type="number"
              mode="decimal"
            />
            <label className="qm-field">
              <Eyebrow style={{ marginBottom: 5 }}>Down payment plan</Eyebrow>
              <select
                className="qm-input"
                name="downPaymentOption"
                value={f.downPaymentOption}
                onChange={(e) => setF((s) => ({
                  ...s, downPaymentOption: e.target.value, downPaymentEdited: false,
                }))}
              >
                <option value="10%">Down payment 10%</option>
                <option value="20%">Down payment 20%</option>
              </select>
            </label>
            <Derived
              label={`Down payment (${f.downPaymentOption} − booking)`}
              name="downPayment"
              active={f.downPaymentEdited}
              displayValue={f.downPaymentEdited ? f.downPayment : Math.round(d.down)}
              onChange={setOverride('downPayment', 'downPaymentEdited')}
              onRelease={release('downPaymentEdited')}
            />
            <ReadonlyAuto label="Balance amount" value={d.balance} />
          </div>
        </Section>

        <Section title="Payment milestone dates">
          <div className="qm-grid">
            <DateField
              label="Booking date"
              name="bookingDate"
              value={f.bookingDate}
              onChange={set('bookingDate')}
            />
            <DateField
              label="Down payment date"
              name="downPaymentDate"
              value={f.downPaymentDate}
              onChange={set('downPaymentDate')}
            />
            <DateField
              label="Sale deed date"
              name="saleDeedDate"
              value={f.saleDeedDate}
              onChange={set('saleDeedDate')}
            />
          </div>
        </Section>

        <Section title="Stamp duty & registration">
          <div className="qm-grid">
            <Field
              label="Stamp duty %"
              name="stampDutyPercent"
              value={f.stampDutyPercent}
              onChange={set('stampDutyPercent')}
              type="number"
              mode="decimal"
            />
            <ReadonlyAuto label="Stamp duty amount" value={d.stampDuty} />
            <ReadonlyAuto
              label="Registration (1% ≤ ₹30L, else ₹30,000)"
              value={d.registration}
            />
          </div>
        </Section>

        <Section title="Administrative charges">
          <div className="qm-grid">
            <Field
              label="Mutation & 7/12"
              name="mutation"
              value={f.mutation}
              onChange={set('mutation')}
              type="number"
              mode="decimal"
            />
            <Field
              label="Maintenance (3 years)"
              name="societyCharges"
              value={f.societyCharges}
              onChange={set('societyCharges')}
              type="number"
              mode="decimal"
            />
            <Derived
              label="Admin total"
              name="adminTotal"
              active={f.adminEdited}
              displayValue={f.adminEdited ? f.adminTotal : Math.round(d.adminTotal)}
              onChange={setOverride('adminTotal', 'adminEdited')}
              onRelease={release('adminEdited')}
            />
          </div>
        </Section>

        <div className="qm-lines">
          {lines.map(([l, v]) => (
            <div key={l} className="qm-line">
              <span>{l}</span><span>{inr(v)}</span>
            </div>
          ))}
        </div>

        {err && (
          <div className="qm-error" role="alert">
            {err}
          </div>
        )}

        <div className="qm-actions">
          <button
            type="button"
            onClick={save}
            disabled={saveState === 'saving'}
            className={`qm-btn qm-btn--primary${saveState === 'saved' ? ' is-saved' : ''}`}
          >
            {saveLabel}
          </button>
          <button type="button" onClick={print} className="qm-btn qm-btn--outline">
            Print / PDF
          </button>
          <button type="button" onClick={onClose} className="qm-btn qm-btn--ghost">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
