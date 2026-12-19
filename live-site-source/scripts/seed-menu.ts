// Copies the built-in menu (src/lib/menu-seed.ts) into Firestore's `menu_items` collection.
//
// Usage:
//   1. Firebase console → Project settings → Service accounts → "Generate new private key".
//      Save the JSON somewhere OUTSIDE this repo (never commit it).
//   2. Point GOOGLE_APPLICATION_CREDENTIALS at that file and run:
//        PowerShell:  $env:GOOGLE_APPLICATION_CREDENTIALS="C:\keys\k-table.json"; npm run seed:menu
//        bash:        GOOGLE_APPLICATION_CREDENTIALS=~/keys/k-table.json npm run seed:menu
//
// Re-running is safe: each dish is written to a fixed document id, so it overwrites instead of duplicating.
import { applicationDefault, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { MENU_SEED } from "../src/lib/menu-seed.ts";

if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  console.error("Set GOOGLE_APPLICATION_CREDENTIALS to your service-account JSON file first.");
  process.exit(1);
}

initializeApp({ credential: applicationDefault() });
const db = getFirestore();

const batch = db.batch();
for (const { id, ...item } of MENU_SEED) {
  batch.set(db.collection("menu_items").doc(id), item);
}
await batch.commit();
console.log(`Seeded ${MENU_SEED.length} menu items into Firestore.`);
