import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

const requiredEnv = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
];

// Fail fast instead of shipping a white page: Firebase needs these values at
// build time. Locally they come from .env; on Netlify from Environment Variables.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const missing = requiredEnv.filter((key) => !env[key]?.trim());

  if (missing.length > 0) {
    console.error(
      `\n⚠️  Missing Firebase config: ${missing.join(', ')}\n` +
        'Values come from .env locally, or from Netlify → Site configuration → ' +
        'Environment variables (they must have actual values, not blank entries).\n' +
        'The app will not render without them.\n',
    );
    throw new Error(`Missing required env vars: ${missing.join(', ')}`);
  }

  return {
    plugins: [react()],
    server: {
      port: 5173,
      host: true,
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            react: ['react', 'react-dom', 'react-router-dom'],
            firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore'],
          },
        },
      },
    },
  };
});