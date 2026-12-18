"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { GoThrillLogo } from "@/components/GoThrillLogo";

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
    const closeTimer = window.setTimeout(() => setClosing(true), 1640);
    const finishTimer = window.setTimeout(() => setVisible(false), 1960);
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
      <svg className="gt-entry-cinematic" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="gt-entry-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#071426" />
            <stop offset=".58" stopColor="#193b50" />
            <stop offset=".82" stopColor="#cf7157" />
            <stop offset="1" stopColor="#ffc27b" />
          </linearGradient>
          <radialGradient id="gt-entry-sun" cx=".5" cy=".5" r=".5">
            <stop offset="0" stopColor="#fff7cf" />
            <stop offset=".38" stopColor="#ffd388" />
            <stop offset="1" stopColor="#f69a62" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="gt-entry-trail" x1="0" y1="1" x2="1" y2="0">
            <stop stopColor="#ffd18a" />
            <stop offset="1" stopColor="#fff8d8" />
          </linearGradient>
        </defs>
        <rect width="1440" height="900" fill="url(#gt-entry-sky)" />
        <circle className="gt-entry-sun" cx="1040" cy="480" r="180" fill="url(#gt-entry-sun)" />
        <path className="gt-entry-ridge gt-entry-ridge-back" d="M0 650 180 510l150 92 200-202 150 160 170-138 180 174 180-216 230 212v158H0Z" />
        <path className="gt-entry-ridge gt-entry-ridge-mid" d="M0 720 200 555l150 96 220-145 160 128 210-182 180 170 170-104 150 128v254H0Z" />
        <path className="gt-entry-ridge gt-entry-ridge-front" d="M0 774 190 626l180 94 210-148 240 120 220-178 220 178 180-98v306H0Z" />
        <path
          className="gt-entry-trail"
          d="M198 738c94-40 124-92 204-122 72-27 128-15 182-72 54-57 42-118 124-160 65-33 115-18 168-81"
          fill="none"
          stroke="url(#gt-entry-trail)"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray="12 15"
        />
        <g className="gt-entry-compass">
          <circle cx="1100" cy="255" r="42" fill="none" stroke="rgba(255,243,210,.7)" strokeWidth="2" />
          <path d="m1100 224 9 22 22 9-22 9-9 22-9-22-22-9 22-9Z" fill="#fff1c9" />
          <circle cx="1100" cy="255" r="5" fill="#f58a55" />
        </g>
      </svg>
      <div className="gt-entry-lockup">
        <GoThrillLogo className="gt-entry-logo" />
        <span>
          <span className="gt-entry-welcome">{welcomeRole === "ORGANIZER" ? "Welcome" : "Gear up"}, {welcomeName}!</span>
          <strong>Go<span>Thrill</span></strong>
          <small>{welcomeRole === "ORGANIZER" ? "Preparing your organizer studio..." : "Mapping live trails & open seats..."}</small>
        </span>
      </div>
      <span className="gt-entry-progress" aria-hidden="true" />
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
