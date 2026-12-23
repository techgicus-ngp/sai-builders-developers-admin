// src/services/siteVisitService.js
import {
  collection, deleteDoc, doc, onSnapshot, query, where,
} from 'firebase/firestore';
// Use the same db import line as your quotationService.js.
import { db } from '@/config/firebase';

export const SITE_VISITS = 'saibuilder_site_visits';

const col = () => collection(db, SITE_VISITS);

/** visitDate is saved as ISO text by the app; a Timestamp works too. */
const toDate = (v) => {
  if (!v) return null;
  const d = typeof v.toDate === 'function' ? v.toDate() : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** The selfie is stored as plain base64, sometimes with its data: prefix. */
const photoSrc = (v) => {
  const s = String(v || '').trim();
  if (!s) return '';
  return /^(data:image\/|https:\/\/)/.test(s) ? s : `data:image/jpeg;base64,${s}`;
};

const read = (snap) => {
  const v = snap.data();
  return {
    id: snap.id,
    customerName: v.customerName || '',
    customerPhone: String(v.customerPhone || ''),
    projectInterest: v.projectInterest || '',
    plotNumber: String(v.plotNumber || ''),
    remarks: v.remarks || '',
    employeeId: v.employeeId || '',
    employeeName: v.employeeName || '',
    locationAddress: v.locationAddress || '',
    latitude: Number(v.latitude) || 0,
    longitude: Number(v.longitude) || 0,
    photo: photoSrc(v.selfieBase64),
    visitDate: toDate(v.visitDate),
  };
};

const newestFirst = (a, b) => (b.visitDate?.getTime() || 0) - (a.visitDate?.getTime() || 0);

/**
 * Live site visits, newest first: all of them for an admin, otherwise only
 * the employee's own. Sorted here, so no composite index is needed.
 * Returns the unsubscribe function.
 */
export function watchSiteVisits(uid, onChange, onError, { isAdmin = false } = {}) {
  return onSnapshot(
    isAdmin ? col() : query(col(), where('employeeId', '==', uid)),
    (snap) => onChange(snap.docs.map(read).sort(newestFirst)),
    onError,
  );
}

export function deleteSiteVisit(id) {
  return deleteDoc(doc(db, SITE_VISITS, id));
}
