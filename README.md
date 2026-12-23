# Clocking In

A time-tracking app for business owners and their workers, built with React, TypeScript, Vite, Firebase Authentication, and Cloud Firestore.

## Features

| Role | Features |
| --- | --- |
| **Owner** | Create an account, add workers, review their shifts, see monthly totals, and inspect previous values for edited shifts. |
| **Worker** | Clock in and out, browse shifts by month, edit past shifts, and change their password. |

Shift edits create an append-only history record that owners can review.

## Requirements

- Node.js 18 or later and npm
- A Firebase project with a web app registered

## Configure Firebase

1. Create your own Firebase project and register a web app.
2. In Firebase Authentication, enable the **Email/Password** sign-in provider.
3. Create a Cloud Firestore database.
4. Copy `.env.example` to `.env.local` and fill in the values from the Firebase web app configuration:

   ```sh
   cp .env.example .env.local
   ```

   The `VITE_FIREBASE_*` values are client-side Firebase configuration and will be included in the browser bundle. They are not admin credentials. Never put a Firebase Admin service-account key or other private credential in a `VITE_*` variable.

5. Add the domain where you will host the app to Firebase Authentication's **Authorized domains**.

The checked-in `.firebaserc` contains a default Firebase project selection. Use your own project when deploying: select it with `firebase use --add`, or pass `--project YOUR_FIREBASE_PROJECT_ID` to each deploy command.

## Run locally

```sh
npm ci
npm run dev
```

Vite prints the local development URL after it starts. To check a production build:

```sh
npm run build
```

## Deploy Firebase rules, indexes, and hosting

Install the Firebase CLI and authenticate:

```sh
npm install --global firebase-tools
firebase login
```

Deploy the Firestore rules and indexes to your project:

```sh
firebase deploy --only firestore --project YOUR_FIREBASE_PROJECT_ID
```

Build the app using your local `.env.local`, then deploy the generated `dist/` directory:

```sh
npm run build
firebase deploy --only hosting --project YOUR_FIREBASE_PROJECT_ID
```

If you host on Netlify instead, configure the six required `VITE_FIREBASE_*` variables in the site's build environment. The build will fail if any required Firebase configuration is missing.

## Worker accounts

An owner creates a worker account by entering the worker's email and a temporary password. The worker signs in with those credentials and can change their password from the app. Account creation is handled through the Firebase client SDK; it does not require Cloud Functions.

## Data model and access rules

```text
users/{uid}                              User role and profile
timeEntries/{entryId}                    Shift and clock-in/out details
timeEntries/{entryId}/history/{editId}   Previous shift values and edit metadata
```

Firestore access is controlled by [firestore.rules](./firestore.rules), and required composite indexes are defined in [firestore.indexes.json](./firestore.indexes.json). Deploy and review these rules for your own Firebase project before using the app with real worker data.

## Maintenance scripts

Some scripts in `scripts/` use the Firebase Admin SDK and require privileged Google credentials through `GOOGLE_APPLICATION_CREDENTIALS`. These scripts can access or modify Firestore data; review them before use, run them only with authorization, and never commit their credential files or output containing personal data.

## License

This project is distributed under the [MIT License](./LICENSE).
