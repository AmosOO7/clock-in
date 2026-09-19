# ⏱ Clocking In

A time-tracking app for a business owner and their workers, built with **React + TypeScript + Vite** and **Firebase (Spark free plan)** - Auth + Firestore only, no Cloud Functions (which require the paid Blaze plan).

## Features

| Who | What they can do |
| --- | --- |
| **Owner** | Create an account, sign in, add workers by email (the worker gets a sign-in account instantly), see each worker's shifts, see which days were **edited**, click an edited day to see **what was there before**, and see the **monthly total hours** per worker. |
| **Worker** | Sign in with the email + temporary password the owner set, **clock in / clock out** (with a live timer), browse past shifts by month, **edit** a past shift, and change their own password. |

Every edit writes an immutable snapshot to a `history` subcollection - the owner sees the "✎ edited" badge and can expand the day to view the previous clock-in/clock-out times and hours.

## Project structure

```
clocking-in/
├── .env                      # ← your Firebase config (kept from before, don't share it)
├── firebase.json             # hosting + firestore deploy config
├── firestore.rules           # security rules (owner ↔ worker isolation)
├── firestore.indexes.json    # composite indexes required by the queries
├── index.html
├── package.json
├── src/
│   ├── main.tsx / App.tsx    # entry + routes
│   ├── firebase/config.ts    # Firebase init
│   ├── context/AuthContext.tsx
│   ├── types/index.ts
│   ├── utils/                # dates, time math, error messages
│   ├── services/entries.ts   # Firestore reads/writes for shifts
│   ├── components/           # topbar, modals, month navigator, guards…
│   ├── pages/                # auth, owner dashboard, worker detail, worker dashboard
│   └── styles/global.css
└── dist/                     # production build
```

## Run locally

```bash
npm install
npm run dev        # http://localhost:5173
```

The app reads your Firebase config from `.env` (already present). The keys there match your existing Firebase project (`clock-in-b2243`).

## First-time Firebase setup

1. **Firebase Console → Authentication → Sign-in method**: enable **Email/Password**. (Spark includes free Auth.)
2. **Deploy the security rules and indexes** (needed once, and again after any change):
   ```bash
   npm install -g firebase-tools
   firebase login
   firebase deploy --only firestore
   ```
   This uploads `firestore.rules` and `firestore.indexes.json`. Without the indexes, the month queries will fail in production with a link to create them.
3. Run the app, create an owner account, then **+ Add worker** with the worker's email and a temporary password.

## Deploy to Firebase Hosting (Spark)

```bash
npm run build
firebase deploy --only hosting
```

## How worker accounts work on the Spark plan

Cloud Functions (the usual way to create users server-side) require the paid Blaze plan, so the app uses a client-side pattern instead:

1. The owner enters the worker's **email + temporary password**.
2. `createUserWithEmailAndPassword` creates the account - there's a brief, invisible session switch (the UI shows a "Creating worker account…" spinner and automatically signs the owner back in).
3. The worker logs in with that email + password and can change it from their dashboard.

## Data model

```
users/{uid}                 → role: 'owner' | 'worker', ownerId (workers only), email, displayName
timeEntries/{entryId}       → uid, ownerId, date (YYYY-MM-DD), clockIn, clockOut, hours,
                              status: 'open' | 'closed', edited, editCount
timeEntries/{entryId}/history/{editId}  → previous {date, clockIn, clockOut, hours}, editedAt
```

Security rules ensure:
- a worker can only read/write their **own** entries,
- an owner can only read the entries **of their own workers**,
- edit history is **append-only** (no updates/deletes).

## Notes

- Hours are computed from clock-in → clock-out and rounded to 2 decimals.
- "This month" totals on the owner dashboard update live while workers work.
- The `.env` file is your secret config - never commit it or share it.
- Node 18+ is required (the project is pinned to Vite 6 for that reason).