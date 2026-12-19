import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaV3Provider, type AppCheck } from 'firebase/app-check';
import { getAuth, signInAnonymously, type Auth, type User } from 'firebase/auth';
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

const recaptchaSiteKey = (
  import.meta.env.VITE_RECAPTCHA_SITE_KEY as string | undefined
)?.trim();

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
let cachedAuth: Auth | null = null;
let cachedDb: Database | null = null;
let cachedAppCheck: AppCheck | null = null;
let authPromise: Promise<User | null> | null = null;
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

function initAppCheckIfConfigured(app: FirebaseApp) {
  if (cachedAppCheck || !recaptchaSiteKey || typeof window === 'undefined') {
    return;
  }
  try {
    cachedAppCheck = initializeAppCheck(app, {
      provider: new ReCaptchaV3Provider(recaptchaSiteKey),
      isTokenAutoRefreshEnabled: true,
    });
  } catch {
    // Keep app functional if App Check fails to initialize in restricted environments
  }
}

export function getFirebaseApp(): FirebaseApp | null {
  if (!isFirebaseConfigured() || isBrowserOffline()) {
    return null;
  }
  if (!cachedApp) {
    cachedApp = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  }
  initAppCheckIfConfigured(cachedApp);
  return cachedApp;
}

export function getFirebaseAuth(): Auth | null {
  const app = getFirebaseApp();
  if (!app) return null;
  if (!cachedAuth) {
    cachedAuth = getAuth(app);
  }
  return cachedAuth;
}

/**
 * Ensures the client holds a silent Firebase Anonymous Auth session before
 * reading or writing Firebase Realtime Database paths protected by `auth != null`.
 */
export async function ensureFirebaseAuth(): Promise<User | null> {
  const auth = getFirebaseAuth();
  if (!auth) return null;
  if (auth.currentUser) return auth.currentUser;
  if (authPromise) return authPromise;

  authPromise = (async () => {
    try {
      await auth.authStateReady();
      if (auth.currentUser) {
        return auth.currentUser;
      }
      const credential = await signInAnonymously(auth);
      return credential.user;
    } catch {
      return null;
    } finally {
      authPromise = null;
    }
  })();

  return authPromise;
}

export function getFirebaseDatabase(): Database | null {
  const app = getFirebaseApp();
  if (!app) {
    return null;
  }

  if (!cachedDb) {
    cachedDb = getDatabase(app);
    bindNetworkListeners();
  }

  if (!cachedAuth?.currentUser) {
    void ensureFirebaseAuth();
  }

  return cachedDb;
}

export async function getAuthenticatedFirebaseDatabase(): Promise<Database | null> {
  const db = getFirebaseDatabase();
  if (!db) return null;
  const user = await ensureFirebaseAuth();
  return user ? db : null;
}
