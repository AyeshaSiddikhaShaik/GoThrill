"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { GoThrillLogo } from "@/components/GoThrillLogo";

type User = { name: string; email: string; role: "EXPLORER" | "ORGANIZER" };

const links = [
  { href: "/experiences", label: "Explore Adventures" },
  { href: "/why-go-thrill", label: "Why GoThrill" },
  { href: "/reservations", label: "My Bookings" },
  { href: "/host", label: "Organizer Studio" }
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [signOutError, setSignOutError] = useState("");
  const [activeHolds, setActiveHolds] = useState(0);
  const [holdsError, setHoldsError] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const displayName =
    user?.name && !/^veil\b/i.test(user.name) ? user.name : user ? "Adventure explorer" : "";
  const visibleLinks = links.filter(
    (link) => link.href !== "/host" || user?.role === "ORGANIZER"
  );
  const isActiveLink = (href: string) =>
    href === "/experiences"
      ? pathname === href || pathname.startsWith("/experiences/")
      : pathname.startsWith(href);

  useEffect(() => {
    let active = true;
    setDrawerOpen(false);
    fetch("/api/auth/me")
      .then(async (response) => {
        if (!response.ok) return null;
        const result = await response.json();
        return result.user as User;
      })
      .then((current) => {
        if (!active) return;
        setUser(current);
      })
      .catch(() => {
        if (active) setUser(null);
      });
    return () => {
      active = false;
    };
  }, [pathname]);

  useEffect(() => {
    if (!user) {
      setActiveHolds(0);
      setHoldsError("");
      return;
    }
    let active = true;
    async function refreshHolds() {
      try {
        const response = await fetch("/api/me/reservations");
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || "Active holds could not be refreshed.");
        const holds = (result.reservations as { status: string; expires_at: string }[])
          .filter((reservation) =>
            reservation.status === "HELD" &&
            Date.parse(reservation.expires_at) > Date.now()
          );
        if (active) {
          setActiveHolds(holds.length);
          setHoldsError("");
        }
      } catch {
        if (active) setHoldsError("Active hold count could not be refreshed.");
      }
    }
    void refreshHolds();
    const timer = window.setInterval(() => void refreshHolds(), 15000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [user]);

  async function signOut() {
    setSignOutError("");
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("Sign out could not be completed.");
      setUser(null);
      router.push("/login");
      router.refresh();
    } catch {
      setSignOutError("Could not sign out. Please try again.");
    }
  }

  if (pathname === "/login" || pathname === "/register") return null;

  return (
    <header className="site-nav gt-nav">
      <nav className="gt-nav-inner">
        <Link href="/" className="gt-brand" aria-label="GoThrill home">
          <GoThrillLogo className="gt-mountain-mark" />
          <span>
            <span className="gt-brand-name"><span>Go</span><em>Thrill</em></span>
            <span className="gt-brand-tagline">Book the bold stuff.</span>
          </span>
        </Link>

        <div className="gt-nav-links">
          {visibleLinks.map((link) => {
            const active = isActiveLink(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`gt-nav-link ${active ? "active" : ""}`}
                aria-current={active ? "page" : undefined}
              >
                {link.label}
                {link.href === "/reservations" && activeHolds > 0 && (
                  <span className="gt-hold-badge">{activeHolds}</span>
                )}
              </Link>
            );
          })}
        </div>

        <div className="gt-nav-account">
          {user ? (
            <>
              <span className="gt-nav-user">
                {displayName || user.email}
              </span>
              <button
                onClick={signOut}
                className="gt-nav-signout"
              >
                Sign out
              </button>
            </>
          ) : (
            <Link
              href="/login"
              className="gt-nav-signout"
            >
              Sign in
            </Link>
          )}
          <button
            type="button"
            className="gt-menu-toggle"
            aria-expanded={drawerOpen}
            aria-controls="gt-mobile-drawer"
            onClick={() => setDrawerOpen((open) => !open)}
          >
            <span aria-hidden="true">{drawerOpen ? "×" : "☰"}</span>
            <span className="sr-only">{drawerOpen ? "Close menu" : "Open menu"}</span>
          </button>
        </div>
      </nav>
      {signOutError && (
        <p role="alert" className="gt-nav-error">
          {signOutError}
        </p>
      )}
      {holdsError && <p role="status" className="gt-nav-error">{holdsError}</p>}
      {drawerOpen && (
        <div className="gt-mobile-drawer-backdrop" onClick={() => setDrawerOpen(false)}>
          <nav
            id="gt-mobile-drawer"
            className="gt-mobile-drawer"
            aria-label="Main navigation"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="gt-mobile-drawer-head">
              <span>Make room for outside.</span>
              <button type="button" onClick={() => setDrawerOpen(false)} aria-label="Close menu">×</button>
            </div>
            {visibleLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`gt-drawer-link ${isActiveLink(link.href) ? "active" : ""}`}
                onClick={() => setDrawerOpen(false)}
              >
                {link.label}
                {link.href === "/reservations" && activeHolds > 0 && (
                  <span className="gt-hold-badge">{activeHolds}</span>
                )}
                <span aria-hidden="true">→</span>
              </Link>
            ))}
            {!user && <Link href="/login" className="gt-button gt-drawer-signin" onClick={() => setDrawerOpen(false)}>Sign in to book</Link>}
          </nav>
        </div>
      )}
    </header>
  );
}
