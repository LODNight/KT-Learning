import {
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut,
  onAuthStateChanged,
  type User,
} from 'firebase/auth';
import { getFirebaseAuth } from './config';
import type { UserProfile } from '@/types/progress';

function toUserProfile(user: User, overrideDisplayName?: string): UserProfile {
  const fallbackName = user.email?.split('@')[0] || 'Học viên';
  return {
    uid: user.uid,
    displayName: overrideDisplayName?.trim() || user.displayName || fallbackName,
    photoURL: user.photoURL ?? null,
    email: user.email ?? null,
  };
}

export async function signInWithGoogle(): Promise<UserProfile> {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error('Firebase Auth chưa được cấu hình.');
  }

  const provider = new GoogleAuthProvider();
  const credential = await signInWithPopup(auth, provider);
  return toUserProfile(credential.user);
}

export async function signInWithEmail(email: string, password: string): Promise<UserProfile> {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error('Firebase Auth chưa được cấu hình.');
  }

  const credential = await signInWithEmailAndPassword(auth, email, password);
  return toUserProfile(credential.user);
}

export async function signUpWithEmail(
  email: string,
  password: string,
  displayName: string
): Promise<UserProfile> {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error('Firebase Auth chưa được cấu hình.');
  }

  const trimmedName = displayName.trim();
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  if (trimmedName) {
    await updateProfile(credential.user, { displayName: trimmedName });
  }
  return toUserProfile(credential.user, trimmedName);
}

export async function signOutUser(): Promise<void> {
  const auth = getFirebaseAuth();
  if (!auth) {
    return;
  }
  await signOut(auth);
}

export function subscribeAuthState(cb: (user: UserProfile | null) => void): () => void {
  const auth = getFirebaseAuth();
  if (!auth) {
    cb(null);
    return () => {};
  }

  return onAuthStateChanged(auth, (fbUser) => {
    cb(fbUser ? toUserProfile(fbUser) : null);
  });
}
