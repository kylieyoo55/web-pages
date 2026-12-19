import { useEffect, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { firebaseAuth, isFirebaseConfigured } from "@/lib/firebase";

// Keep in sync with isAdmin() in firestore.rules — the rules are what actually protect data.
export const ADMIN_EMAILS = ["kylieyoo55@gmail.com"];

export const isAdminUser = (u: User | null) =>
  !!u && u.emailVerified && ADMIN_EMAILS.includes((u.email ?? "").toLowerCase());

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(isFirebaseConfigured);

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    return onAuthStateChanged(firebaseAuth(), (u) => {
      setUser(u);
      setLoading(false);
    });
  }, []);

  return { user, isAdmin: isAdminUser(user), loading };
}

export const RESTAURANT = {
  name: "K-Table",
  address: "12 Cairngorm Dr, Highland Park, Auckland, New Zealand",
  mapQuery: "12 Cairngorm Dr, Highland Park, Auckland, New Zealand",
  hours: "Open daily · 11:00 AM – 9:00 PM",
  email: "kylieyoo55@gmail.com",
};
