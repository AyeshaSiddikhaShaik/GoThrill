"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

export function ThresholdTransition() {
  const pathname = usePathname();
  const [welcome, setWelcome] = useState("");
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (pathname !== "/" || sessionStorage.getItem("veil_threshold_pending") !== "1") {
      return;
    }

    sessionStorage.removeItem("veil_threshold_pending");
    let active = true;
    let timer: number | undefined;

    fetch("/api/auth/me")
      .then(async (response) => {
        if (!response.ok) return null;
        const result = await response.json();
        return result.user as { name?: string; email?: string };
      })
      .then((user) => {
        if (!active) return;
        setWelcome(user?.name || user?.email || "Explorer");
        setVisible(true);
        const reducedMotion = window.matchMedia(
          "(prefers-reduced-motion: reduce)"
        ).matches;
        timer = window.setTimeout(() => setVisible(false), reducedMotion ? 500 : 1450);
      })
      .catch(() => {
        if (active) setVisible(false);
      });

    return () => {
      active = false;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [pathname]);

  if (!visible) return null;

  return (
    <div className="threshold-overlay" role="dialog" aria-label="Entering VEIL">
      <div className="threshold-stars" />
      <div className="threshold-ring threshold-ring-outer" />
      <div className="threshold-ring threshold-ring-inner" />
      <div className="threshold-floor" />
      <div className="threshold-copy">
        <span className="text-[10px] uppercase tracking-[0.38em] text-cyan-100/70">
          The world is waiting
        </span>
        <h2 className="mt-4 font-display text-5xl text-white sm:text-7xl">
          Welcome, {welcome}.
        </h2>
        <p className="mt-5 text-xs uppercase tracking-[0.24em] text-slate-400">
          Step beyond the ordinary
        </p>
      </div>
      <button
        onClick={() => setVisible(false)}
        className="absolute right-6 top-6 rounded-full border border-white/20 px-4 py-2 text-xs text-white/75 hover:text-white"
      >
        Skip <span aria-hidden="true">→</span>
      </button>
    </div>
  );
}
