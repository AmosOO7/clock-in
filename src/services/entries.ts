import {
  addDoc,
  collection,
  doc,
  getDoc,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { db } from "../firebase/config";
import type { EditRecord, TimeEntry } from "../types";
import { computeHours } from "../utils/time";

const entriesRef = () => collection(db, "timeEntries");

/** Start a new shift (open entry) for a worker */
export async function createOpenEntry(uid: string, ownerId: string) {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  const date = `${year}-${month}-${day}`;

  await addDoc(entriesRef(), {
    uid,
    ownerId,
    date,
    clockIn: now.getTime(),
    clockOut: null,
    hours: 0,
    status: "open",
    edited: false,
    editCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

/** Close an open entry at the current time */
export async function closeEntry(entryId: string) {
  const ref = doc(db, "timeEntries", entryId);
  const snap = await getDoc(ref);
  const data = snap.data();
  if (!snap.exists() || !data) return;

  const clockOut = Date.now();
  const hours = computeHours(data.clockIn as number, clockOut);
  await updateDoc(ref, {
    clockOut,
    hours,
    status: "closed",
    updatedAt: serverTimestamp(),
  });
}

/**
 * A worker edits one of their shifts: snapshots the previous values into the
 * immutable `history` subcollection, then applies the new values.
 */
export async function editEntry(
  entry: TimeEntry,
  clockInMs: number,
  clockOutMs: number,
  dateKey: string,
) {
  const hours = computeHours(clockInMs, clockOutMs);
  const entryRef = doc(db, "timeEntries", entry.id);
  const historyRef = doc(collection(db, "timeEntries", entry.id, "history"));

  const batch = writeBatch(db);
  batch.set(historyRef, {
    entryId: entry.id,
    workerId: entry.uid,
    ownerId: entry.ownerId,
    date: dateKey,
    previous: {
      date: entry.date,
      clockIn: entry.clockIn,
      clockOut: entry.clockOut,
      hours: entry.hours,
    },
    editedAt: serverTimestamp(),
  });
  batch.update(entryRef, {
    date: dateKey,
    clockIn: clockInMs,
    clockOut: clockOutMs,
    hours,
    edited: true,
    editCount: increment(1),
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    console.error("Failed to write edit history for entry", entry.id, err);
    throw err;
  }
}

/** The worker's open (in-progress) entry, if any */
export function openEntryQuery(uid: string) {
  return query(
    entriesRef(),
    where("uid", "==", uid),
    where("status", "==", "open"),
    limit(1),
  );
}

/** Entries for one worker within a month, newest day first */
export function entriesForMonth(uid: string, startKey: string, endKey: string) {
  return query(
    entriesRef(),
    where("uid", "==", uid),
    where("date", ">=", startKey),
    where("date", "<=", endKey),
    orderBy("date", "desc"),
  );
}

/** All entries for an owner within a month (any worker), for monthly totals */
export function ownerEntriesForMonth(
  ownerId: string,
  startKey: string,
  endKey: string,
) {
  return query(
    entriesRef(),
    where("ownerId", "==", ownerId),
    where("date", ">=", startKey),
    where("date", "<=", endKey),
  );
}

/** Edit history for a single entry, newest first */
export function historyForEntry(entryId: string) {
  return query(
    collection(db, "timeEntries", entryId, "history"),
    orderBy("editedAt", "desc"),
  );
}

export function entryFromDoc(
  id: string,
  data: Record<string, unknown>,
): TimeEntry {
  return {
    id,
    uid: String(data.uid ?? ""),
    ownerId: String(data.ownerId ?? ""),
    date: String(data.date ?? ""),
    clockIn: Number(data.clockIn ?? 0),
    clockOut: data.clockOut == null ? null : Number(data.clockOut),
    hours: Number(data.hours ?? 0),
    status: (data.status ?? "closed") as TimeEntry["status"],
    edited: Boolean(data.edited),
    editCount: Number(data.editCount ?? 0),
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
  };
}

export function editRecordFromDoc(
  id: string,
  data: Record<string, unknown>,
): EditRecord {
  const prev = (data.previous ?? {}) as Record<string, unknown>;
  return {
    id,
    entryId: String(data.entryId ?? ""),
    workerId: String(data.workerId ?? ""),
    ownerId: String(data.ownerId ?? ""),
    date: String(data.date ?? ""),
    previous: {
      date: String(prev.date ?? ""),
      clockIn: Number(prev.clockIn ?? 0),
      clockOut: prev.clockOut == null ? null : Number(prev.clockOut),
      hours: Number(prev.hours ?? 0),
    },
    editedAt: data.editedAt,
  };
}
