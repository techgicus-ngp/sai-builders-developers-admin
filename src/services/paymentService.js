// src/services/paymentService.js
import {
  addDoc, collection, deleteDoc, doc, onSnapshot, query, serverTimestamp, where,
} from 'firebase/firestore';
// Use the same db import line as your quotationService.js.
import { db } from '@/config/firebase';

export const PAYMENTS = 'payments';

const col = () => collection(db, PAYMENTS);

const toDate = (v) => {
  if (!v) return null;
  const d = typeof v.toDate === 'function' ? v.toDate() : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};

const read = (snap) => {
  const p = snap.data();
  return {
    ...p,
    id: snap.id,
    amount: Number(p.amount) || 0,
    paidOn: toDate(p.paidOn),
    createdAt: toDate(p.createdAt),
  };
};

// A payment just added has no server time yet, so it counts as newest.
const added = (p) => (p.createdAt ? p.createdAt.getTime() : Number.MAX_SAFE_INTEGER);
const newestFirst = (a, b) => (b.paidOn?.getTime() || 0) - (a.paidOn?.getTime() || 0) || added(b) - added(a);

export async function addPayment(data) {
  const ref = await addDoc(col(), { ...data, createdAt: serverTimestamp() });
  return ref.id;
}

export function deletePayment(id) {
  return deleteDoc(doc(db, PAYMENTS, id));
}

/**
 * Live payments, newest first. Admins get all of them. An employee gets
 * every payment on their own bookings, whoever recorded it, so the balance
 * they see is always complete. Returns the unsubscribe function.
 */
export function watchPayments(uid, onChange, onError, { isAdmin = false } = {}) {
  return onSnapshot(
    isAdmin ? col() : query(col(), where('bookingOwnerUid', '==', uid)),
    (snap) => onChange(snap.docs.map(read).sort(newestFirst)),
    onError,
  );
}
