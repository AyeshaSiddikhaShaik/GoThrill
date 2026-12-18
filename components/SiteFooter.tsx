"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { GoThrillLogo } from "@/components/GoThrillLogo";

export function SiteFooter() {
  const pathname = usePathname();
  if (pathname === "/login" || pathname === "/register") return null;

  return (
    <footer className="gt-site-footer">
      <div className="gt-site-footer-main">
        <Link href="/experiences" className="gt-footer-brand">
          <GoThrillLogo className="gt-footer-logo" />
          <span>
            <strong>Go<span>Thrill</span></strong>
            <small>Book the bold stuff.</small>
          </span>
        </Link>
        <div className="gt-footer-trust">
          <span className="gt-footer-trust-mark" aria-hidden="true">✓</span>
          <span><strong>Adventure-ready, your way</strong><small>Check session details, safety requirements and refund terms before you go.</small></span>
        </div>
        <nav className="gt-footer-links" aria-label="Footer">
          <Link href="/experiences">Explore adventures</Link>
          <Link href="/why-go-thrill">Why GoThrill</Link>
          <Link href="/reservations">My bookings</Link>
          <Link href="/host">Organizer Studio</Link>
        </nav>
      </div>
      <div className="gt-site-footer-bottom">
        <span>© GoThrill</span>
        <span>Made for the moments that take you outside.</span>
      </div>
    </footer>
  );
}
