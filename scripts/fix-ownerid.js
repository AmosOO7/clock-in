/*
Backfill missing ownerId on timeEntries by looking up the worker profile.
Usage:
  - Install deps: npm install firebase-admin
  - Set env: GOOGLE_APPLICATION_CREDENTIALS=/path/to/serviceAccount.json
  - Run: node scripts/fix-ownerid.js
*/

import * as admin from "firebase-admin";

if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  console.error(
    "Set GOOGLE_APPLICATION_CREDENTIALS to a service account JSON file.",
  );
  process.exit(1);
}

admin.initializeApp();
const db = admin.firestore();

async function main() {
  console.log("Scanning timeEntries for missing ownerId...");
  const snapshot = await db
    .collection("timeEntries")
    .where("ownerId", "==", null)
    .get();
  console.log("Found", snapshot.size, "entries with null ownerId");

  // Also check entries where ownerId field is missing
  const all = await db.collection("timeEntries").get();
  const missing = [];
  all.forEach((doc) => {
    const data = doc.data();
    if (
      !Object.prototype.hasOwnProperty.call(data, "ownerId") ||
      data.ownerId == null
    ) {
      missing.push({ id: doc.id, uid: data.uid });
    }
  });
  console.log("Total missing ownerId count:", missing.length);

  for (const e of missing) {
    try {
      if (!e.uid) {
        console.warn("Entry", e.id, "has no uid, skipping");
        continue;
      }
      const userDoc = await db.collection("users").doc(e.uid).get();
      if (!userDoc.exists) {
        console.warn("Worker profile missing for", e.uid, "skipping", e.id);
        continue;
      }
      const ownerId = userDoc.data().ownerId;
      if (!ownerId) {
        console.warn("Worker", e.uid, "has no ownerId, skipping", e.id);
        continue;
      }
      await db.collection("timeEntries").doc(e.id).update({ ownerId });
      console.log("Updated", e.id, "-> ownerId", ownerId);
    } catch (err) {
      console.error("Failed to update", e.id, err);
    }
  }
  console.log("Done");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
