import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { FIREBASE_CONFIG, isFirebaseConfigured } from './env';

export { isFirebaseConfigured };

export function getFirebaseApp(): FirebaseApp | null {
  if (typeof window === 'undefined' || !isFirebaseConfigured) {
    return null;
  }

  try {
    return getApps().length > 0 ? getApp() : initializeApp(FIREBASE_CONFIG);
  } catch {
    return null;
  }
}

export function getFirebaseAuth(): Auth | null {
  const app = getFirebaseApp();
  if (!app) {
    return null;
  }

  try {
    return getAuth(app);
  } catch {
    return null;
  }
}
