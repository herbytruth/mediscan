import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getAuth, signInAnonymously, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { getStorage, type FirebaseStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
};

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let storage: FirebaseStorage | null = null;

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId
);

if (isFirebaseConfigured) {
  if (!getApps().length) {
    app = initializeApp(firebaseConfig);
  } else {
    app = getApps()[0];
  }
  auth = getAuth(app);
  db = getFirestore(app);
  storage = getStorage(app);
}

export { app, auth, db, storage };

/**
 * Initializes anonymous authentication session.
 * Ensures an active user ID exists for security rules and privacy scoping.
 */
export async function initAnonymousUser(): Promise<string> {
  if (auth) {
    try {
      const userCredential = await signInAnonymously(auth);
      return userCredential.user.uid;
    } catch (err) {
      console.warn('Firebase anonymous auth failed, using local anonymous session:', err);
    }
  }

  // Fallback local session ID for zero-dependency offline mode
  let localUid = sessionStorage.getItem('mediscan_anon_uid') || sessionStorage.getItem('arogya_anon_uid');
  if (!localUid) {
    localUid = 'anon_' + crypto.randomUUID();
    sessionStorage.setItem('mediscan_anon_uid', localUid);
  }
  return localUid;
}

export function getCurrentUserId(): string {
  if (auth && auth.currentUser) {
    return auth.currentUser.uid;
  }
  return sessionStorage.getItem('mediscan_anon_uid') || sessionStorage.getItem('arogya_anon_uid') || 'anon_guest';
}
