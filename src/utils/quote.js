// Quotation arithmetic & Firestore mapping — exact match with user-side Quote.js

import { SESSION_KEY } from '@/config/constants';

const num = (v, d = 0) => {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : d;
};

export const AGREEMENT_PCT = 0.20;
export const REG_CAP = 3000000;      // ₹30 lakh
export const REG_PCT = 0.01;
export const REG_FIXED = 30000;

export const BOOKING_DEFAULT = 51000;
export const MUTATION_DEFAULT = 15000;
export const SOCIETY_DEFAULT = 13500;
export const STAMP_PCT_DEFAULT = 6;

const storedUid = () => {
  try {
    return localStorage.getItem(SESSION_KEY) || '';
  } catch {
    return '';
  }
};

export const userUid = (user) => user?.uid || user?.id || storedUid();

/** 1% up to ₹30L, a flat ₹30,000 above it. */
export const autoRegistration = (total) => (
  total <= REG_CAP ? total * REG_PCT : REG_FIXED
);

/** yyyy-mm-dd for <input type="date">; '' for nothing. */
export const dateIn = (d) => {
  if (!d) return '';
  const x = d.toDate ? d.toDate() : new Date(d);
  if (Number.isNaN(x.getTime())) return '';
  const p = (n) => String(n).padStart(2, '0');
  return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}`;
};

export const dateOut = (s) => (s ? new Date(`${s}T00:00:00`) : null);

export function emptyForm({ plotNo = '', areaSqft = 0, projectName = '' } = {}) {
  return {
    customerName: '',
    mobileNumber: '',
    address: '',
    projectName,
    plotNumber: plotNo,
    plotSize: areaSqft ? String(Math.round(areaSqft)) : '',
    ratePerSqFt: '',
    bookingAmount: String(BOOKING_DEFAULT),
    downPaymentOption: '20%',
    downPayment: '',
    stampDutyPercent: String(STAMP_PCT_DEFAULT),
    mutation: String(MUTATION_DEFAULT),
    societyCharges: String(SOCIETY_DEFAULT),
    totalPlotAmount: '',
    adminTotal: '',
    quotationDate: dateIn(new Date()),
    bookingDate: '',
    downPaymentDate: '',
    saleDeedDate: '',
    totalEdited: false,
    downPaymentEdited: false,
    adminEdited: false,
  };
}

/** Everything computed, in one pass, from what the user typed. */
export function derive(f) {
  const size = num(f.plotSize);
  const rate = num(f.ratePerSqFt);
  const booking = num(f.bookingAmount);
  const sdPct = num(f.stampDutyPercent, STAMP_PCT_DEFAULT);
  const mutation = num(f.mutation);
  const society = num(f.societyCharges);

  const total = f.totalEdited ? num(f.totalPlotAmount) : size * rate;
  const agreement = total * AGREEMENT_PCT;

  const pct = f.downPaymentOption === '10%' ? 0.10 : 0.20;
  const autoDown = Math.max(0, total * pct - booking);
  const down = f.downPaymentEdited ? num(f.downPayment) : autoDown;

  const balance = Math.max(0, total - agreement - booking);

  const stampDuty = (total * sdPct) / 100;
  const registration = autoRegistration(total);

  const autoAdmin = stampDuty + registration + mutation + society;
  const adminTotal = f.adminEdited ? num(f.adminTotal) : autoAdmin;

  return {
    total,
    agreement,
    booking,
    autoDown,
    down,
    balance,
    stampDutyPercent: sdPct,
    stampDuty,
    registration,
    mutation,
    society,
    autoAdmin,
    adminTotal,
    finalTotal: total + adminTotal,
  };
}

export function toDoc(f, d, user) {
  return {
    customerName: f.customerName.trim(),
    mobileNumber: f.mobileNumber.trim(),
    address: f.address.trim(),
    projectName: f.projectName.trim(),
    plotNumber: f.plotNumber.trim(),
    plotSize: num(f.plotSize),
    ratePerSqFt: num(f.ratePerSqFt),
    totalPlotAmount: d.total,
    bookingAmount: d.booking,
    downPayment: d.down,
    loanAmount: d.balance,
    stampDutyPercent: d.stampDutyPercent,
    stampDutyAmount: d.stampDuty,
    registrationPercent: 0,
    registrationAmount: d.registration,
    mutation: d.mutation,
    societyCharges: d.society,
    adminTotal: d.adminTotal,
    finalTotalAmount: d.finalTotal,
    quotationDate: dateOut(f.quotationDate) || new Date(),
    bookingDate: dateOut(f.bookingDate),
    downPaymentDate: dateOut(f.downPaymentDate),
    saleDeederDate: dateOut(f.saleDeedDate),
    createdByUid: userUid(user),
    createdByName: user?.name || user?.displayName || '',
  };
}

const asDate = (v) => {
  if (!v) return null;
  const x = v.toDate ? v.toDate() : new Date(v);
  return Number.isNaN(x.getTime()) ? null : x;
};

/** Firestore record → the plain object the document renderer wants. */
export function fromDoc(data, id) {
  const rawLoan = Number(data.loanAmount);
  const rawBalance = Number(data.balanceAmount);
  const loanAmount = Number.isFinite(rawLoan) && rawLoan !== 0
    ? rawLoan
    : (Number.isFinite(rawBalance) ? rawBalance : 0);

  return {
    id,
    customerName: data.customerName || '',
    mobileNumber: data.mobileNumber || '',
    address: data.address || '',
    projectName: data.projectName || '',
    plotNumber: data.plotNumber || '',
    plotSize: Number(data.plotSize) || 0,
    ratePerSqFt: Number(data.ratePerSqFt) || 0,
    totalPlotAmount: Number(data.totalPlotAmount) || 0,
    bookingAmount: Number(data.bookingAmount) || 0,
    downPayment: Number(data.downPayment) || 0,
    loanAmount,
    stampDutyPercent: Number(data.stampDutyPercent) || 0,
    stampDutyAmount: Number(data.stampDutyAmount) || 0,
    registrationAmount: Number(data.registrationAmount) || 0,
    mutation: Number(data.mutation) || 0,
    societyCharges: Number(data.societyCharges) || 0,
    adminTotal: Number(data.adminTotal) || 0,
    finalTotalAmount: Number(data.finalTotalAmount) || 0,
    quotationDate: asDate(data.quotationDate) || new Date(),
    bookingDate: asDate(data.bookingDate),
    downPaymentDate: asDate(data.downPaymentDate),
    saleDeederDate: asDate(data.saleDeederDate),
    createdByUid: data.createdByUid || data.employeeId || '',
    createdByName: data.createdByName || '',
  };
}

/** An existing record back into form state, for editing. */
export function toForm(q) {
  return {
    ...emptyForm(),
    customerName: q.customerName,
    mobileNumber: q.mobileNumber,
    address: q.address,
    projectName: q.projectName,
    plotNumber: q.plotNumber,
    plotSize: String(q.plotSize || ''),
    ratePerSqFt: String(q.ratePerSqFt || ''),
    bookingAmount: String(q.bookingAmount || 0),
    downPayment: String(q.downPayment || 0),
    stampDutyPercent: String(q.stampDutyPercent || STAMP_PCT_DEFAULT),
    mutation: String(q.mutation || 0),
    societyCharges: String(q.societyCharges || 0),
    totalPlotAmount: String(q.totalPlotAmount || 0),
    adminTotal: String(q.adminTotal || 0),
    quotationDate: dateIn(q.quotationDate),
    bookingDate: dateIn(q.bookingDate),
    downPaymentDate: dateIn(q.downPaymentDate),
    saleDeedDate: dateIn(q.saleDeederDate),
    downPaymentOption:
      q.totalPlotAmount > 0
      && ((q.downPayment + q.bookingAmount) / q.totalPlotAmount) * 100 <= 12
        ? '10%' : '20%',
    totalEdited: true,
    downPaymentEdited: true,
    adminEdited: true,
  };
}
