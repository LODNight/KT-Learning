import { getFirestore, type Firestore } from 'firebase/firestore';
import { getFirebaseApp, getFirebaseAuth, isFirebaseConfigured } from './app';

export { getFirebaseAuth, isFirebaseConfigured };

export function getFirebaseDb(): Firestore | null {
  const app = getFirebaseApp();
  if (!app) {
    return null;
  }

  try {
    return getFirestore(app);
  } catch {
    return null;
  }
}
