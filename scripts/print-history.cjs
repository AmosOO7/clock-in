#!/usr/bin/env node
const fs = require("fs");
const entryId = process.argv[2];
if (!entryId) {
  console.error("Usage: node scripts/print-history.cjs <entryId>");
  process.exit(1);
}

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
      admin.initializeApp();
    }
  } catch (err) {
    console.error("Failed to initialize firebase-admin:", err);
    process.exit(1);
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

  const histRef = db
    .collection("timeEntries")
    .doc(entryId)
    .collection("history");
  const snap = await histRef.get();
  console.log("history docs for entry", entryId, "count:", snap.size);
  snap.forEach((d) => {
    console.log("- id:", d.id, JSON.stringify(d.data(), null, 2));
  });
  process.exit(0);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
