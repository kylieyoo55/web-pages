import {
  getApp,
  getApps,
  initializeApp,
  type FirebaseApp,
  type FirebaseOptions,
} from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";

// Web config values are public by design; access is enforced by firestore.rules.
// Set them in .env.local (localhost) and in Vercel → Project → Settings → Environment Variables.
const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(config.apiKey && config.projectId);

function app(): FirebaseApp {
  if (!isFirebaseConfigured) {
    throw new Error(
      "Firebase is not configured. Copy .env.example to .env.local and fill in your Firebase web app config.",
    );
  }
  return getApps().length ? getApp() : initializeApp(config as FirebaseOptions);
}

// Lazy getters so nothing initialises during SSR unless actually used.
export const firebaseAuth = (): Auth => getAuth(app());
export const db = (): Firestore => getFirestore(app());

/**
 * Firestore writes wait forever when the database can't be reached (for example if it was
 * never created in the Firebase console). Give up after a while with a useful message.
 */
export function withTimeout<T>(p: Promise<T>, ms = 15_000): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_, reject) =>
      setTimeout(
        () =>
          reject(
            new Error(
              "Can't reach the database. In Firebase console → Firestore Database, make sure a database has been created (Standard edition, ID “(default)”), then try again.",
            ),
          ),
        ms,
      ),
    ),
  ]);
}
