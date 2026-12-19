import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { signOut as firebaseSignOut } from "firebase/auth";
import { firebaseAuth } from "@/lib/firebase";
import { useAuth } from "@/lib/auth";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link
      to="/"
      className={`font-display text-2xl text-primary bg-cream px-2 py-0.5 rounded-md ${className}`}
    >
      K-TABLE
    </Link>
  );
}

export function Header() {
  const { user, isAdmin } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const signOut = async () => {
    await qc.cancelQueries();
    qc.clear();
    await firebaseSignOut(firebaseAuth());
    navigate({ to: "/", replace: true });
  };
  const link = "kicker hover:text-primary transition-colors";
  return (
    <header className="sticky top-0 z-40 bg-primary text-primary-foreground print:hidden">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4">
        <Logo />
        <nav className="hidden md:flex items-center gap-7">
          <Link to="/menu" className={link + " hover:text-cream"}>
            Menu
          </Link>
          <Link
            to="/takeaway"
            search={{ session_id: undefined, cancelled: false }}
            className={link + " hover:text-cream"}
          >
            Takeaway
          </Link>
          <Link to="/booking" className={link + " hover:text-cream"}>
            Book a table
          </Link>
          <Link to="/reviews" className={link + " hover:text-cream"}>
            Reviews
          </Link>
          <a href="/#faq" className={link + " hover:text-cream"}>
            FAQ
          </a>
          <a href="/#visit" className={link + " hover:text-cream"}>
            Visit
          </a>
          {isAdmin && (
            <Link to="/admin" className={link + " hover:text-cream"}>
              Admin
            </Link>
          )}
        </nav>
        <div className="flex items-center gap-2">
          {user ? (
            <Button variant="pillInk" size="sm" onClick={signOut}>
              Sign out
            </Button>
          ) : (
            <Button variant="pillInk" size="sm" asChild>
              <Link to="/auth">Sign in</Link>
            </Button>
          )}
          <Button
            variant="pillInk"
            size="sm"
            className="bg-cream text-ink hover:bg-cream/85"
            asChild
          >
            <Link to="/booking">Book</Link>
          </Button>
        </div>
      </div>
      <nav className="flex md:hidden justify-center gap-5 pb-2">
        <Link to="/menu" className={link}>
          Menu
        </Link>
        <Link to="/takeaway" search={{ session_id: undefined, cancelled: false }} className={link}>
          Takeaway
        </Link>
        <Link to="/booking" className={link}>
          Book
        </Link>
        <Link to="/reviews" className={link}>
          Reviews
        </Link>
        {isAdmin && (
          <Link to="/admin" className={link}>
            Admin
          </Link>
        )}
      </nav>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="bg-ink text-cream overflow-hidden print:hidden">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 md:grid-cols-4">
        <div className="flex flex-col items-start gap-5">
          <Logo />
          <p className="max-w-xs text-sm leading-relaxed text-cream/70">
            Good food, good mood. Authentic Korean dining in Highland Park, Auckland.
          </p>
        </div>
        <div className="space-y-2 text-sm">
          <p className="kicker text-primary">Explore</p>
          <Link to="/menu" className="block hover:text-primary">
            Menu
          </Link>
          <Link
            to="/takeaway"
            search={{ session_id: undefined, cancelled: false }}
            className="block hover:text-primary"
          >
            Takeaway
          </Link>
          <Link to="/booking" className="block hover:text-primary">
            Book a table
          </Link>
          <Link to="/reviews" className="block hover:text-primary">
            Reviews
          </Link>
          <Link to="/auth" className="block hover:text-primary">
            Sign in
          </Link>
        </div>
        <div className="space-y-2 text-sm">
          <p className="kicker text-primary">Visit</p>
          <p>12 Cairngorm Dr</p>
          <p>Highland Park, Auckland</p>
          <p>New Zealand</p>
        </div>
        <div className="space-y-2 text-sm">
          <p className="kicker text-primary">Hours</p>
          <p>Open daily</p>
          <p>11:00 AM – 9:00 PM</p>
          <p>Lunch combo 11:30 – 2:30</p>
        </div>
      </div>
      <div className="font-display text-primary text-[24vw] leading-[0.8] text-center select-none -mb-[3vw]">
        K-TABLE
      </div>
    </footer>
  );
}
