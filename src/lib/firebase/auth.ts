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

let isSigningUp = false;
const authListeners = new Set<(user: UserProfile | null) => void>();

function emitAuthState(user: UserProfile | null): void {
  authListeners.forEach((listener) => {
    listener(user);
  });
}

export function toUserProfile(user: User, overrideDisplayName?: string): UserProfile {
  return {
    uid: user.uid,
    displayName: overrideDisplayName?.trim() || user.displayName?.trim() || 'Học viên',
    photoURL: user.photoURL ?? null,
    email: user.email ?? null,
  };
}

export async function resolveUserProfile(
  user: User,
  overrideDisplayName?: string
): Promise<UserProfile> {
  let isAdmin = false;
  try {
    const tokenResult = await user.getIdTokenResult();
    isAdmin = Boolean(tokenResult.claims.admin);
  } catch {
    isAdmin = false;
  }
  return {
    ...toUserProfile(user, overrideDisplayName),
    isAdmin,
  };
}

export async function signInWithGoogle(): Promise<UserProfile> {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error('Firebase Auth chưa được cấu hình.');
  }

  const provider = new GoogleAuthProvider();
  const credential = await signInWithPopup(auth, provider);
  return resolveUserProfile(credential.user);
}

export async function signInWithEmail(email: string, password: string): Promise<UserProfile> {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error('Firebase Auth chưa được cấu hình.');
  }

  const credential = await signInWithEmailAndPassword(auth, email, password);
  return resolveUserProfile(credential.user);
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
  isSigningUp = true;
  try {
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    if (trimmedName) {
      await updateProfile(credential.user, { displayName: trimmedName });
    }
    const profile = await resolveUserProfile(credential.user, trimmedName);
    isSigningUp = false;
    emitAuthState(profile);
    return profile;
  } catch (err) {
    isSigningUp = false;
    if (auth.currentUser) {
      emitAuthState(await resolveUserProfile(auth.currentUser));
    }
    throw err;
  } finally {
    isSigningUp = false;
  }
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

  let active = true;
  let eventSeq = 0;

  authListeners.add(cb);
  const unsubscribeFirebase = onAuthStateChanged(auth, (fbUser) => {
    if (isSigningUp) {
      return;
    }
    const seq = ++eventSeq;
    if (!fbUser) {
      if (active) cb(null);
      return;
    }
    void resolveUserProfile(fbUser).then((profile) => {
      if (!active || seq !== eventSeq || isSigningUp) {
        return;
      }
      cb(profile);
    });
  });

  return () => {
    active = false;
    authListeners.delete(cb);
    unsubscribeFirebase();
  };
}
