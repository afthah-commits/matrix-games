import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getDatabase, goOffline, goOnline, type Database } from 'firebase/database';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL as string | undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
};

export function isBrowserOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

export function isFirebaseConfigured(): boolean {
  if (import.meta.env.MODE === 'test') {
    return false;
  }
  return Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.databaseURL &&
      firebaseConfig.projectId
  );
}

let cachedApp: FirebaseApp | null = null;
let cachedDb: Database | null = null;
let listenersBound = false;

function bindNetworkListeners() {
  if (listenersBound || typeof window === 'undefined') return;
  listenersBound = true;
  window.addEventListener('offline', () => {
    if (cachedDb) goOffline(cachedDb);
  });
  window.addEventListener('online', () => {
    if (cachedDb) goOnline(cachedDb);
  });
}

export function getFirebaseDatabase(): Database | null {
  if (!isFirebaseConfigured() || isBrowserOffline()) {
    return null;
  }

  if (!cachedApp) {
    cachedApp = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  }

  if (!cachedDb) {
    cachedDb = getDatabase(cachedApp);
    bindNetworkListeners();
  }

  return cachedDb;
}
