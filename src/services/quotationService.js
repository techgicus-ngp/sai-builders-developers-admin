import {
  addDoc, collection, deleteDoc, doc, getCountFromServer, getDoc, onSnapshot,
  orderBy, query, updateDoc,
} from 'firebase/firestore';

import { db } from '@/config/firebase';
import { COLLECTIONS } from '@/config/constants';
import { fromDoc } from '@/utils/quote';

export const QUOTATIONS = COLLECTIONS.quotations;

const col = () => collection(db, QUOTATIONS);

const ts = (v) => {
  if (!v) return 0;
  if (typeof v.toMillis === 'function') return v.toMillis();
  if (typeof v.seconds === 'number') return v.seconds * 1000;
  const t = (v instanceof Date ? v : new Date(v)).getTime();
  return Number.isNaN(t) ? 0 : t;
};

/* Field names a quotation's owner uid might be stored under. */
const OWNER_FIELDS = [
  'createdByUid', 'created_by_uid', 'createdBy', 'employeeId',
  'employeeUid', 'userId', 'uid',
];

const ownedBy = (raw, uid) =>
  OWNER_FIELDS.some((f) => raw[f] != null && String(raw[f]) === String(uid));

export async function createQuotation(data) {
  const ref = await addDoc(col(), data);
  return ref.id;
}

export function updateQuotation(id, data) {
  return updateDoc(doc(db, QUOTATIONS, id), data);
}

export function deleteQuotation(id) {
  return deleteDoc(doc(db, QUOTATIONS, id));
}

export async function getQuotation(id) {
  const snap = await getDoc(doc(db, QUOTATIONS, id));
  return snap.exists() ? fromDoc(snap.data(), snap.id) : null;
}

export function watchAllQuotations(onChange, onError) {
  return onSnapshot(
    query(col(), orderBy('quotationDate', 'desc')),
    (snap) => onChange(snap.docs.map((d) => fromDoc(d.data(), d.id))),
    onError,
  );
}

/**
 * Live quotations for one employee, or all quotations when isAdmin is true.
 * Sorting & owner matching run client-side so no composite index is needed.
 */
export function watchEmployeeQuotations(uid, onChange, onError, { isAdmin = false } = {}) {
  return onSnapshot(
    col(),
    (snap) => {
      try {
        const all = snap.docs.map((d) => ({ id: d.id, raw: d.data() }));
        const filtered = isAdmin
          ? all
          : all.filter((x) => ownedBy(x.raw, uid));
        const list = filtered.map((x) => fromDoc(x.raw, x.id));
        list.sort((a, b) => ts(b.quotationDate) - ts(a.quotationDate));
        onChange(list);
      } catch (e) {
        console.error('[quotations] processing failed', e);
        onError(e);
      }
    },
    onError,
  );
}

/** Aggregate count for the admin overview card. */
export async function countQuotations() {
  const snap = await getCountFromServer(col());
  return snap.data().count;
}
