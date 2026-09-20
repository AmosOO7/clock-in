#!/usr/bin/env node
/**
 * Backfill script: ensure every timeEntry and its history docs have `ownerId`.
 * Usage:
 *   export GOOGLE_APPLICATION_CREDENTIALS=/path/to/serviceAccount.json
 *   node scripts/backfill-ownerid.cjs
 */
const fs = require("fs");
const pathEnv = process.env.GOOGLE_APPLICATION_CREDENTIALS;

(async function main() {
  let admin;
  try {
    const mod = await import("firebase-admin");
    admin = mod && mod.default ? mod.default : mod;
  } catch (err) {
    console.error("Failed to import firebase-admin:", err);
    process.exit(1);
  }

  if (!pathEnv) {
    console.error(
      "Set GOOGLE_APPLICATION_CREDENTIALS to your service account JSON file",
    );
    process.exit(1);
  }

  // Try to read the service account JSON explicitly and initialize with it.
  try {
    const raw = fs.readFileSync(pathEnv, "utf8");
    const sa = JSON.parse(raw);
    if (
      admin &&
      admin.credential &&
      typeof admin.credential.cert === "function"
    ) {
      admin.initializeApp({ credential: admin.credential.cert(sa) });
    } else {
      // Fallback to default init (ADC)
      admin.initializeApp();
    }
  } catch (err) {
    console.error("Failed to initialize firebase-admin with cert:", err);
    try {
      admin.initializeApp();
    } catch (err2) {
      console.error("Failed to initialize firebase-admin:", err2);
      process.exit(1);
    }
  }

  let db;
  try {
    const modFs = await import("firebase-admin/firestore");
    db = modFs && modFs.getFirestore ? modFs.getFirestore() : undefined;
  } catch (e) {
    if (typeof admin.firestore === "function") db = admin.firestore();
  }
  if (!db) {
    console.error("Failed to obtain Firestore instance from firebase-admin");
    process.exit(1);
  }

  console.log(
    "Scanning timeEntries for missing ownerId and backfilling history...",
  );
  const entriesSnap = await db.collection("timeEntries").get();
  console.log("Total entries:", entriesSnap.size);
  let entriesUpdated = 0;
  let historyUpdated = 0;

  for (const entryDoc of entriesSnap.docs) {
    const entry = entryDoc.data();
    let ownerId = entry.ownerId;

    if (!ownerId && entry.uid) {
      const userDoc = await db.collection("users").doc(entry.uid).get();
      if (userDoc.exists) ownerId = userDoc.data().ownerId;
    }

    if (ownerId && !entry.ownerId) {
      try {
        await entryDoc.ref.update({ ownerId });
        entriesUpdated++;
        console.log("Updated timeEntry", entryDoc.id, "-> ownerId", ownerId);
      } catch (err) {
        console.error("Failed to update timeEntry", entryDoc.id, err);
      }
    }

    // Backfill history subcollection
    const histRef = entryDoc.ref.collection("history");
    const histSnap = await histRef.get();
    for (const h of histSnap.docs) {
      const hdata = h.data();
      if (!hdata.ownerId) {
        // Prefer ownerId from history doc if present, otherwise from parent entry,
        // otherwise from the worker profile referenced by workerId.
        let hOwner = ownerId || hdata.ownerId;
        if (!hOwner && hdata.workerId) {
          const w = await db.collection("users").doc(hdata.workerId).get();
          if (w.exists) hOwner = w.data().ownerId;
        }
        if (hOwner) {
          try {
            await h.ref.update({ ownerId: hOwner });
            historyUpdated++;
            console.log("Updated history", h.id, "-> ownerId", hOwner);
          } catch (err) {
            console.error("Failed to update history", h.id, err);
          }
        } else {
          console.log("Skipping history", h.id, "no ownerId resolvable");
        }
      }
    }
  }

  console.log(
    "Done.",
    entriesUpdated,
    "entries updated;",
    historyUpdated,
    "history docs updated.",
  );
  process.exit(0);
})().catch((err) => {
  console.error("Backfill failed:", err);
  process.exit(1);
});
