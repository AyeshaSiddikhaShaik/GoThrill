"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { MountainMark } from "@/components/MountainMark";

type User = { name: string; email: string; role: "EXPLORER" | "ORGANIZER" };

const links = [
  { href: "/experiences", label: "Adventures" },
  { href: "/reservations", label: "My Bookings" },
  { href: "/host", label: "Host an Adventure" }
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [signOutError, setSignOutError] = useState("");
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
    fetch("/api/auth/me")
      .then(async (response) => {
        if (!response.ok) return null;
        const result = await response.json();
        return result.user as User;
      })
      .then((current) => {
        if (active) setUser(current);
      })
      .catch(() => {
        if (active) setUser(null);
      });
    return () => {
      active = false;
    };
  }, [pathname]);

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

  if (pathname === "/login") return null;

  return (
    <header className="site-nav gt-nav">
      <nav className="gt-nav-inner">
        <Link href="/" className="gt-brand" aria-label="GoThrill home">
          <MountainMark className="gt-mountain-mark" />
          <span>
            <span className="gt-brand-name">GoThrill</span>
            <span className="gt-brand-tagline">Book the bold stuff..</span>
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
        </div>
      </nav>
      {signOutError && (
        <p role="alert" className="gt-nav-error">
          {signOutError}
        </p>
      )}
      <div className="gt-nav-mobile">
        {visibleLinks.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className={`gt-nav-link ${isActiveLink(link.href) ? "active" : ""}`}
          >
            {link.label}
          </Link>
        ))}
      </div>
    </header>
  );
}
