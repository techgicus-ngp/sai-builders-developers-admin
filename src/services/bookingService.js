// src/services/bookingService.js
import {
  collection, doc, getDoc, onSnapshot, query, runTransaction, serverTimestamp, where,
} from 'firebase/firestore';
// Use the same db import line as your quotationService.js.
import { db } from '@/config/firebase';
import { fromDoc } from '@/utils/quote';

export const BOOKINGS = 'sai-bookings';
const MAPS = 'maps';

const AVAILABLE = 'Available';
const BOOKED = 'Booked';

const col = () => collection(db, BOOKINGS);

const read = (snap) => {
  const data = snap.data();
  return {
    ...fromDoc(data, snap.id),
    quotationId: data.quotationId || '',
    customerEmail: data.customerEmail || '',
    mapId: data.mapId || '',
    plotSrNo: data.plotSrNo || '',
  };
};

const norm = (v) => String(v ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
const statusOf = (plot) => String(plot.status || AVAILABLE).trim();
const isFree = (plot) => norm(statusOf(plot)) === norm(AVAILABLE);

/** Where a booking's plot sits in the map's plots array, or -1. */
function plotIndex(plots, booking, bookingId) {
  const mine = plots.findIndex((p) => p.bookingId === bookingId);
  if (mine >= 0 && norm(plots[mine].plotNo) === norm(booking.plotNumber)) return mine;
  const sameNo = (p) => norm(p.plotNo) === norm(booking.plotNumber);
  const exact = plots.findIndex((p) => sameNo(p) && String(p.srNo ?? '') === String(booking.plotSrNo ?? ''));
  return exact >= 0 ? exact : plots.findIndex(sameNo);
}

/** Reads the maps a transaction needs and writes back only the changed ones. */
async function openMaps(tx, ids) {
  const maps = new Map();
  for (const id of new Set(ids.filter(Boolean))) {
    const ref = doc(db, MAPS, id);
    const snap = await tx.get(ref);
    if (snap.exists()) maps.set(id, { ref, plots: [...(snap.data().plots ?? [])], changed: false });
  }
  return {
    get: (id) => maps.get(id),
    write: () => maps.forEach((m) => { if (m.changed) tx.update(m.ref, { plots: m.plots }); }),
  };
}

/**
 * Mark the plot as this booking's and copy the customer's name, mobile and
 * email onto it. Available becomes Booked; a later stage (Token, Agreement,
 * Sold…) is left as it is.
 *
 * keeping: the booking already had this plot, so never refuse the save.
 */
function takePlot(maps, booking, bookingId, { isAdmin, keeping }) {
  if (!booking.mapId) return;
  const map = maps.get(booking.mapId);
  const i = map ? plotIndex(map.plots, booking, bookingId) : -1;
  if (i < 0) {
    if (keeping) return;
    throw new Error(`Plot ${booking.plotNumber} was not found in this layout. Pick the plot again.`);
  }
  const plot = map.plots[i];
  const mine = plot.bookingId === bookingId;

  if (!isFree(plot) && !mine) {
    if (plot.bookingId) {
      if (keeping) return;
      throw new Error(`Plot ${booking.plotNumber} already has a booking. Choose another plot.`);
    }
    // Marked by hand on the map: only an admin may add the booking for it.
    if (!keeping && !isAdmin) {
      throw new Error(`Plot ${booking.plotNumber} is already marked ${statusOf(plot)}. Ask an admin to book it.`);
    }
  }
  // Details typed on the map by hand are kept where the booking has none.
  const keep = (value) => (mine || isFree(plot) ? '' : value || '');
  map.plots[i] = {
    ...plot,
    status: isFree(plot) ? BOOKED : plot.status,
    bookingId,
    ownerName: booking.customerName || keep(plot.ownerName),
    contactPhone: booking.mobileNumber || keep(plot.contactPhone),
    contactEmail: booking.customerEmail || keep(plot.contactEmail),
  };
  map.changed = true;
}

/** Give the plot back: Booked becomes Available with no customer, a later stage stays. */
function freePlot(maps, booking, bookingId) {
  const map = booking.mapId ? maps.get(booking.mapId) : null;
  const i = map ? plotIndex(map.plots, booking, bookingId) : -1;
  if (i < 0) return;
  const { bookingId: owner, ...plot } = map.plots[i];
  if (owner && owner !== bookingId) return;
  map.plots[i] = norm(statusOf(plot)) === norm(BOOKED) || isFree(plot)
    ? { ...plot, status: AVAILABLE, ownerName: '', contactPhone: '', contactEmail: '' }
    : plot;
  map.changed = true;
}

/** Saves the booking and marks its plot Booked together. Returns the new id. */
export async function createBooking(data, { isAdmin = false } = {}) {
  const ref = doc(col());
  await runTransaction(db, async (tx) => {
    const maps = await openMaps(tx, [data.mapId]);
    takePlot(maps, data, ref.id, { isAdmin, keeping: false });
    tx.set(ref, { ...data, createdAt: serverTimestamp() });
    maps.write();
  });
  return ref.id;
}

/** Updates the booking. If its plot changed, the old plot becomes Available. */
export async function updateBooking(id, data, { isAdmin = false } = {}) {
  const ref = doc(db, BOOKINGS, id);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('This booking no longer exists.');
    const old = snap.data();
    const keeping = norm(old.plotNumber) === norm(data.plotNumber)
      && (old.mapId ? old.mapId === data.mapId : norm(old.projectName) === norm(data.projectName));

    const maps = await openMaps(tx, [old.mapId, data.mapId]);
    if (!keeping) freePlot(maps, old, id);
    takePlot(maps, data, id, { isAdmin, keeping });
    tx.update(ref, { ...data, updatedAt: serverTimestamp() });
    maps.write();
  });
}

/** Deletes the booking and makes its plot Available again. */
export async function deleteBooking(id) {
  const ref = doc(db, BOOKINGS, id);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const old = snap.data();
    const maps = await openMaps(tx, [old.mapId]);
    freePlot(maps, old, id);
    tx.delete(ref);
    maps.write();
  });
}

export async function getBooking(id) {
  const snap = await getDoc(doc(db, BOOKINGS, id));
  return snap.exists() ? read(snap) : null;
}

const time = (b) => new Date(b.quotationDate || 0).getTime() || 0;

/**
 * Live bookings, newest first: every booking for an admin, otherwise only
 * the user's own. Returns the unsubscribe function.
 *
 * Sorted here and not in the query, so no composite index is needed.
 */
export function watchEmployeeBookings(uid, onChange, onError, { isAdmin = false } = {}) {
  return onSnapshot(
    isAdmin ? col() : query(col(), where('createdByUid', '==', uid)),
    (snap) => onChange(snap.docs.map(read).sort((a, b) => time(b) - time(a))),
    onError,
  );
}
