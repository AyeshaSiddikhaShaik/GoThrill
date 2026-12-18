"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { MountainMark } from "@/components/MountainMark";

export function GoThrillEntrance() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const [closing, setClosing] = useState(false);
  const [welcomeName, setWelcomeName] = useState("Explorer");
  const [welcomeRole, setWelcomeRole] = useState("EXPLORER");

  useEffect(() => {
    if (
      (pathname !== "/experiences" && pathname !== "/host") ||
      sessionStorage.getItem("gothrill_entrance_pending") !== "1"
    ) {
      return;
    }

    sessionStorage.removeItem("gothrill_entrance_pending");
    setWelcomeName(sessionStorage.getItem("gothrill_welcome_name") || "Explorer");
    setWelcomeRole(sessionStorage.getItem("gothrill_welcome_role") || "EXPLORER");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    setClosing(false);
    setVisible(true);
    const closeTimer = window.setTimeout(() => setClosing(true), 1480);
    const finishTimer = window.setTimeout(() => setVisible(false), 1760);
    return () => {
      window.clearTimeout(closeTimer);
      window.clearTimeout(finishTimer);
    };
  }, [pathname]);

  if (!visible) return null;

  return (
    <div
      className={`gt-entry-transition${closing ? " is-closing" : ""}`}
      role="status"
      aria-label={`${welcomeRole === "ORGANIZER" ? "Welcome" : "Gear up"}, ${welcomeName}. Preparing your next adventure.`}
      onAnimationEnd={(event) => {
        if (closing && event.target === event.currentTarget) setVisible(false);
      }}
    >
      <div className="gt-entry-ridge" aria-hidden="true" />
      <div className="gt-entry-lockup">
        <MountainMark className="gt-mountain-mark" />
        <span><span className="gt-entry-welcome">{welcomeRole === "ORGANIZER" ? "Welcome" : "Gear up"}, {welcomeName}!</span><strong>Go<span>Thrill</span></strong><small>Preparing your next adventure…</small></span>
      </div>
      <button
        type="button"
        className="gt-entry-skip"
        onClick={() => setVisible(false)}
      >
        Skip <span aria-hidden="true">→</span>
      </button>
    </div>
  );
}
