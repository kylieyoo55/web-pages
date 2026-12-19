import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { FirebaseError } from "firebase/app";
import {
  GoogleAuthProvider,
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
} from "firebase/auth";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { z } from "zod";
import { firebaseAuth, isFirebaseConfigured } from "@/lib/firebase";

const GoogleIcon = () => (
  <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden="true">
    <path
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      fill="#4285F4"
    />
    <path
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      fill="#34A853"
    />
    <path
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      fill="#FBBC05"
    />
    <path
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      fill="#EA4335"
    />
  </svg>
);

export const Route = createFileRoute("/auth")({
  // Only same-site paths, so the link cannot bounce people to another website.
  validateSearch: z.object({
    redirect: z
      .string()
      .regex(/^\/(?!\/)/)
      .optional()
      .catch(undefined),
  }),
  head: () => ({
    meta: [
      { title: "Sign in — K-Table" },
      { name: "description", content: "Sign in to K-Table with Google or email." },
      { property: "og:title", content: "Sign in — K-Table" },
      { property: "og:description", content: "Sign in to K-Table." },
    ],
  }),
  component: Auth,
});

const errorMessage = (e: unknown) => {
  const code = e instanceof FirebaseError ? e.code : "";
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Email or password is incorrect.";
    case "auth/email-already-in-use":
      return "An account with this email already exists.";
    case "auth/weak-password":
      return "Password must be at least 6 characters.";
    case "auth/popup-closed-by-user":
      return "Sign-in window was closed.";
    default:
      return e instanceof Error ? e.message : "Something went wrong.";
  }
};

function Auth() {
  const nav = useNavigate();
  const { redirect } = Route.useSearch();
  const done = () => (redirect ? window.location.assign(redirect) : nav({ to: "/" }));
  const [mode, setMode] = useState<"in" | "up">("in");
  const [rememberMe, setRememberMe] = useState(true);
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<void>) => {
    if (!isFirebaseConfigured) {
      toast.error("Sign-in isn't set up yet (Firebase not configured).");
      return;
    }
    setBusy(true);
    try {
      await setPersistence(
        firebaseAuth(),
        rememberMe ? browserLocalPersistence : browserSessionPersistence,
      );
      await fn();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      if (mode === "up") {
        const { user } = await createUserWithEmailAndPassword(firebaseAuth(), email, pw);
        await sendEmailVerification(user, { url: window.location.origin });
        toast.success("Account created. Check your email to verify your address.");
      } else {
        await signInWithEmailAndPassword(firebaseAuth(), email, pw);
      }
      done();
    });
  };

  const google = () =>
    run(async () => {
      await signInWithPopup(firebaseAuth(), new GoogleAuthProvider());
      done();
    });

  return (
    <section className="mx-auto max-w-md px-4 py-24">
      <h1 className="text-center text-6xl text-primary">{mode === "in" ? "Sign in" : "Sign up"}</h1>
      <Button
        variant="pillOutline"
        className="mt-8 w-full h-11 border-white bg-white text-black hover:bg-gray-100 hover:text-black"
        onClick={google}
        disabled={busy}
      >
        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-white">
          <GoogleIcon />
        </span>
        Continue with Google
      </Button>
      <form onSubmit={submit} className="mt-6 space-y-3">
        <Input
          type="email"
          required
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Input
          type="password"
          required
          minLength={6}
          placeholder="Password"
          value={pw}
          onChange={(e) => setPw(e.target.value)}
        />
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <Checkbox
            checked={rememberMe}
            onCheckedChange={(checked) => setRememberMe(checked === true)}
          />
          Remember me
        </label>
        <Button variant="pill" type="submit" className="w-full h-11" disabled={busy}>
          {mode === "in" ? "Sign in" : "Create account"}
        </Button>
      </form>
      <button
        className="mt-4 w-full text-sm text-muted-foreground underline"
        onClick={() => setMode(mode === "in" ? "up" : "in")}
      >
        {mode === "in" ? "New here? Create an account" : "Have an account? Sign in"}
      </button>
    </section>
  );
}
