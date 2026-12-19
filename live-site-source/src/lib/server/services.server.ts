// Server-only: Firebase Admin and Stripe use secret keys and must never reach the browser.
import { applicationDefault, cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import Stripe from "stripe";
import { ADMIN_EMAILS } from "@/lib/auth";
import { DEFAULT_TABLES, type Table } from "@/lib/booking";

const hasCredentials = () =>
  Boolean(process.env["FIREBASE_SERVICE_ACCOUNT"] || process.env["GOOGLE_APPLICATION_CREDENTIALS"]);

function adminApp() {
  if (getApps().length) return getApps()[0]!;
  const json = process.env["FIREBASE_SERVICE_ACCOUNT"];
  if (json) return initializeApp({ credential: cert(JSON.parse(json)) });
  if (process.env["GOOGLE_APPLICATION_CREDENTIALS"])
    return initializeApp({ credential: applicationDefault() });
  // Checking sign-in tokens only needs the project ID (Google's public keys), so admin
  // photo uploads work before the service account is set up. Database access still needs it.
  const projectId = process.env["VITE_FIREBASE_PROJECT_ID"];
  if (projectId) return initializeApp({ projectId });
  throw new Error("Server is missing FIREBASE_SERVICE_ACCOUNT (see README).");
}

export const adminDb = (): Firestore => {
  if (!hasCredentials())
    throw new Error("Server is missing FIREBASE_SERVICE_ACCOUNT (see README).");
  return getFirestore(adminApp());
};

let stripeClient: Stripe | undefined;
export function stripe(): Stripe {
  const key = process.env["STRIPE_SECRET_KEY"];
  if (!key) throw new Error("Server is missing STRIPE_SECRET_KEY (see README).");
  return (stripeClient ??= new Stripe(key));
}

export type Caller = { uid: string; email: string; name: string; isAdmin: boolean };

/** Checks the Firebase ID token the browser sent and says who is calling. */
export async function verifyCaller(idToken: string): Promise<Caller> {
  let t;
  try {
    t = await getAuth(adminApp()).verifyIdToken(idToken);
  } catch {
    throw new Error("Please sign in again.");
  }
  const email = (t.email ?? "").toLowerCase();
  return {
    uid: t.uid,
    email,
    name: typeof t["name"] === "string" ? t["name"] : "",
    isAdmin: t.email_verified === true && ADMIN_EMAILS.includes(email),
  };
}

export async function loadTables(db = adminDb()): Promise<Table[]> {
  const snap = await db.collection("tables").get();
  if (snap.empty) return DEFAULT_TABLES;
  return snap.docs
    .map((d) => ({ ...(d.data() as Omit<Table, "id">), id: d.id }))
    .filter((t) => t.active)
    .sort((a, b) => a.position - b.position);
}

/** The site's own address, for Stripe's return links. */
export function siteOrigin(request: Request): string {
  if (process.env["SITE_URL"]) return process.env["SITE_URL"].replace(/\/$/, "");
  return new URL(request.url).origin;
}
