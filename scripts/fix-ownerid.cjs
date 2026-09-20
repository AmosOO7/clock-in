/**
 * Backfill missing ownerId on timeEntries by looking up the worker profile.
try {
  // Let firebase-admin pick up the credentials from
  // GOOGLE_APPLICATION_CREDENTIALS (Application Default Credentials).
  admin.initializeApp();
} catch (err) {
  console.error('Failed to initialize firebase-admin:', err);
  process.exit(1);
}
  // applicationDefault() if that fails for any reason.
  try {
    admin.initializeApp({ credential: admin.credential.cert(sa) });
  } catch (e) {
    try {
      admin.initializeApp({
        credential: admin.credential.applicationDefault(),
      });
    } catch (e2) {
      console.error(
        "Failed to initialize firebase-admin with cert or applicationDefault:",
        e,
        e2,
      );
      process.exit(1);
    }
  }
} catch (err) {
  console.error("Failed to initialize firebase-admin:", err);
  process.exit(1);
}

const db = admin.firestore();

const admin = require('firebase-admin');

if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  console.error('Set GOOGLE_APPLICATION_CREDENTIALS to a service account JSON file.');
  process.exit(1);
}

try {
  admin.initializeApp();
} catch (err) {
  console.error('Failed to initialize firebase-admin:', err);
  process.exit(1);
}

const db = admin.firestore();

(async function main() {
  try {
    console.log('Scanning timeEntries for missing ownerId...');
    const all = await db.collection('timeEntries').get();
    const missing = [];
    all.forEach((doc) => {
      const data = doc.data();
      if (!Object.prototype.hasOwnProperty.call(data, 'ownerId') || data.ownerId == null) {
        missing.push({ id: doc.id, uid: data.uid });
      }
    });
    console.log('Total missing ownerId count:', missing.length);

    for (const e of missing) {
      try {
        if (!e.uid) {
          console.warn('Entry', e.id, 'has no uid, skipping');
          continue;
        }
        const userDoc = await db.collection('users').doc(e.uid).get();
        if (!userDoc.exists) {
          console.warn('Worker profile missing for', e.uid, 'skipping', e.id);
          continue;
        }
        const ownerId = userDoc.data().ownerId;
        if (!ownerId) {
          console.warn('Worker', e.uid, 'has no ownerId, skipping', e.id);
          continue;
        }
        await db.collection('timeEntries').doc(e.id).update({ ownerId });
        console.log('Updated', e.id, '-> ownerId', ownerId);
      } catch (err) {
        console.error('Failed to update', e.id, err);
      }
    }
    console.log('Done');
    process.exit(0);
  } catch (err) {
    console.error('Backfill failed:', err);
    process.exit(1);
  }
})();
