import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import { useAuth } from "../context/AuthContext";
import { db } from "../firebase/config";
import type { EditRecord, TimeEntry, UserProfile } from "../types";
import {
  formatDateKey,
  formatOutLabel,
  formatTime,
  monthBounds,
  tsToMs,
} from "../utils/dates";
import { formatHours } from "../utils/time";
import Topbar from "../components/Topbar";
import MonthNavigator from "../components/MonthNavigator";
import LoadingScreen from "../components/LoadingScreen";
import {
  editRecordFromDoc,
  entryFromDoc,
  historyForEntry,
  ownerEntriesForMonth,
} from "../services/entries";

export default function OwnerWorkerDetail() {
  const { workerId } = useParams<{ workerId: string }>();

  const [worker, setWorker] = useState<UserProfile | null>(null);
  const [entries, setEntries] = useState<TimeEntry[]>([]);
  const [monthLoaded, setMonthLoaded] = useState(false);
  const [month, setMonth] = useState(() => new Date());
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [history, setHistory] = useState<EditRecord[]>([]);
  const { profile } = useAuth();

  // Worker profile
  useEffect(() => {
    if (!workerId) return;
    const unsub = onSnapshot(
      doc(db, "users", workerId),
      (snap) => {
        if (snap.exists())
          setWorker({ uid: snap.id, ...snap.data() } as UserProfile);
      },
      (err) => {
        console.error("Worker profile query failed:", err);
      },
    );
    return unsub;
  }, [workerId]);

  // Edit history for the currently expanded entry
  useEffect(() => {
    if (!expandedId) {
      setHistory([]);
      return;
    }
    // Owners: do a one-time read to avoid intermittent onSnapshot permission
    // evaluation failures that can hide history after a refresh.
    if (profile?.role === "owner") {
      (async () => {
        try {
          const ownerQ = query(
            collection(db, "timeEntries", expandedId, "history"),
            where("ownerId", "==", profile.uid),
            orderBy("editedAt", "desc"),
          );
          const snap = await getDocs(ownerQ);

          setHistory(
            snap.docs.map((d) =>
              editRecordFromDoc(d.id, d.data() as Record<string, unknown>),
            ),
          );
        } catch (err) {
          console.error("Edit history getDocs failed for owner:", err);
          setHistory([]);
        }
      })();
      return;
    }

    const unsub = onSnapshot(
      historyForEntry(expandedId),
      (snap) => {
        setHistory(
          snap.docs.map((d) =>
            editRecordFromDoc(d.id, d.data() as Record<string, unknown>),
          ),
        );
      },
      (err) => {
        console.error("Edit history query failed:", err);
        // Fallback: try a one-time getDocs() read
        (async () => {
          try {
            const snap = await getDocs(historyForEntry(expandedId));

            setHistory(
              snap.docs.map((d) =>
                editRecordFromDoc(d.id, d.data() as Record<string, unknown>),
              ),
            );
          } catch (err2) {
            console.error("Edit history fallback also failed:", err2);
          }
        })();
      },
    );
    return unsub;
  }, [expandedId, profile]);

  // Live entry list for this worker + month (reads are gated by rules to the owning owner)
  const { start, end } = monthBounds(month);
  useEffect(() => {
    if (!workerId) return;

    // Owners must query by ownerId to satisfy Firestore query validation.
    // Use the ownerEntriesForMonth helper and filter client-side to this worker.
    let q;
    if (profile?.role === "owner") {
      q = ownerEntriesForMonth(profile.uid, start, end);
    } else {
      q = query(
        collection(db, "timeEntries"),
        where("uid", "==", workerId),
        where("date", ">=", start),
        where("date", "<=", end),
        orderBy("date", "desc"),
      );
    }

    const unsub = onSnapshot(
      q,
      (snap) => {
        setMonthLoaded(true);
        const all = snap.docs.map((d) =>
          entryFromDoc(d.id, d.data() as Record<string, unknown>),
        );
        setEntries(
          all
            .filter((e) => e.uid === workerId)
            .sort((a, b) => (a.date < b.date ? 1 : -1)),
        );
      },
      (err) => {
        console.error("Month entries query failed:", err);
        setMonthLoaded(true);
      },
    );
    return unsub;
  }, [workerId, start, end]);

  // Switching months clears the previous month's data immediately so stale
  // shifts never appear under the wrong month.
  function changeMonth(d: Date) {
    setMonth(d);
    setEntries([]);
    setMonthLoaded(false);
    setExpandedId(null);
  }

  const totalHours = entries
    .filter((e) => e.status === "closed")
    .reduce((sum, e) => sum + e.hours, 0);
  const daysWorked = new Set(entries.map((e) => e.date)).size;
  const editedCount = entries.filter((e) => e.editCount > 0).length;

  if (!workerId) return <LoadingScreen />;

  return (
    <div className="app">
      <Topbar title={worker ? worker.displayName : "Worker"} />
      <main className="page">
        <Link to="/owner" className="back-link">
          ← Back to workers
        </Link>

        <div className="page-head">
          <div>
            <h1>{worker?.displayName ?? "Worker"}</h1>
            <p className="muted">{worker?.email}</p>
          </div>
        </div>

        <MonthNavigator value={month} onChange={changeMonth} />

        <div className="stats-row">
          <div className="stat-card card">
            <span className="stat-label">Total hours</span>
            <span className="stat-big">{formatHours(totalHours)}</span>
          </div>
          <div className="stat-card card">
            <span className="stat-label">Days worked</span>
            <span className="stat-big">{daysWorked}</span>
          </div>
          <div className="stat-card card">
            <span className="stat-label">Edited days</span>
            <span className="stat-big">{editedCount}</span>
          </div>
        </div>

        {!monthLoaded ? (
          <div className="empty-state card">
            <p className="empty-icon" aria-hidden="true">
              📅
            </p>
            <p className="muted">Loading shifts for {monthLabelLong(month)}…</p>
          </div>
        ) : entries.length === 0 ? (
          <div className="empty-state card">
            <p className="empty-icon" aria-hidden="true">
              📅
            </p>
            <p className="muted">
              No shifts recorded in {monthLabelLong(month)}.
            </p>
          </div>
        ) : (
          <ul className="entry-list">
            {entries.map((entry) => (
              <li key={entry.id} className="card entry-row">
                <button
                  type="button"
                  className="entry-main"
                  onClick={() =>
                    setExpandedId(expandedId === entry.id ? null : entry.id)
                  }
                >
                  <div className="entry-date">
                    <span className="entry-day">
                      {formatDateKey(entry.date)}
                    </span>
                    {entry.status === "open" && (
                      <span className="badge live">In progress</span>
                    )}
                    {entry.edited && (
                      <span
                        className="badge warn"
                        title={`Edited ${entry.editCount} time(s)`}
                      >
                        ✎ edited
                        {entry.editCount > 1 ? ` ×${entry.editCount}` : ""}
                      </span>
                    )}
                  </div>
                  <div className="entry-times">
                    {entry.clockOut ? (
                      <>
                        <span>{formatTime(entry.clockIn)}</span>
                        <span className="sep">→</span>
                        <span>
                          {formatOutLabel(entry.clockIn, entry.clockOut)}
                        </span>
                      </>
                    ) : (
                      <span>Clocked in at {formatTime(entry.clockIn)}</span>
                    )}
                  </div>
                  <span className="entry-hours">
                    {formatHours(entry.hours)}
                  </span>
                  <span
                    className={`chevron ${expandedId === entry.id ? "open" : ""}`}
                    aria-hidden="true"
                  >
                    ▾
                  </span>
                </button>

                {expandedId === entry.id && (
                  <div className="entry-detail">
                    <h3>Edit history</h3>
                    {history.length === 0 ? (
                      <p className="muted">This shift has never been edited.</p>
                    ) : (
                      <ul className="history-list">
                        {history.map((h) => {
                          const editedMs = tsToMs(h.editedAt);
                          return (
                            <li key={h.id} className="history-item">
                              <div className="history-head">
                                <strong>
                                  Edited{" "}
                                  {editedMs
                                    ? new Date(editedMs).toLocaleString()
                                    : ""}
                                </strong>
                              </div>
                              <div className="history-body">
                                <span>Before:</span>
                                <code>
                                  {h.previous.date} ·{" "}
                                  {formatTime(h.previous.clockIn)} →{" "}
                                  {h.previous.clockOut
                                    ? formatOutLabel(
                                        h.previous.clockIn,
                                        h.previous.clockOut,
                                      )
                                    : "-"}{" "}
                                  · {formatHours(h.previous.hours)}
                                </code>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}

function monthLabelLong(d: Date): string {
  return d.toLocaleDateString(undefined, { month: "long", year: "numeric" });
}
