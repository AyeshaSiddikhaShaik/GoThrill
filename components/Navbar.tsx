"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type User = { name: string; email: string };

const links = [
  { href: "/", label: "Experiences" },
  { href: "/reservations", label: "My Bookings" },
  { href: "/host", label: "Create Event" }
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [signOutError, setSignOutError] = useState("");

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

  return (
    <header className="site-nav sticky top-0 z-40 border-b border-white/[0.08] bg-[#070910]/85 backdrop-blur-xl">
      <nav className="mx-auto flex min-h-[76px] max-w-[1440px] items-center justify-between gap-5 px-5 sm:px-8 lg:px-12">
        <Link href="/" className="flex shrink-0 items-center gap-3" aria-label="VEIL experiences">
          <span className="veil-mark" aria-hidden="true"><i /><i /><i /></span>
          <span>
            <span className="block text-[13px] font-semibold tracking-[0.36em] text-[#f5f4f1]">VEIL</span>
            <span className="mt-1 block text-[8px] uppercase tracking-[0.22em] text-slate-500">Go beyond the ordinary</span>
          </span>
        </Link>

        <div className="hidden items-center gap-1 md:flex">
          {links.map((link) => {
            const active =
              link.href === "/"
                ? pathname === "/" || pathname.startsWith("/experiences/")
                : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-full px-4 py-2 text-xs transition ${
                  active
                    ? "bg-white/[0.08] text-white"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </div>

        <div className="flex shrink-0 items-center gap-3">
          {user ? (
            <>
              <span className="hidden max-w-36 truncate text-xs text-slate-400 lg:block">
                {user.name || user.email}
              </span>
              <button
                onClick={signOut}
                className="rounded-full border border-white/15 px-3.5 py-2 text-[10px] uppercase tracking-[0.15em] text-slate-300 transition hover:border-cyan-100/50 hover:text-cyan-50"
              >
                Sign out
              </button>
            </>
          ) : (
            <Link
              href="/login"
              className="rounded-full border border-cyan-100/25 px-4 py-2 text-[10px] uppercase tracking-[0.15em] text-cyan-50"
            >
              Sign in
            </Link>
          )}
        </div>
      </nav>
      {signOutError && (
        <p role="alert" className="border-t border-rose-100/10 px-5 py-2 text-center text-xs text-rose-200">
          {signOutError}
        </p>
      )}
      <div className="flex gap-2 overflow-x-auto border-t border-white/[0.05] px-5 py-2 md:hidden">
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className={`whitespace-nowrap rounded-full px-3 py-1.5 text-[10px] ${
              pathname === link.href ? "bg-white/10 text-white" : "text-slate-400"
            }`}
          >
            {link.label}
          </Link>
        ))}
      </div>
    </header>
  );
}
