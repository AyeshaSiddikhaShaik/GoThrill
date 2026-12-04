"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { MountainMark } from "@/components/MountainMark";

export function GoThrillEntrance() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (
      pathname !== "/" ||
      sessionStorage.getItem("gothrill_entrance_pending") !== "1"
    ) {
      return;
    }

    sessionStorage.removeItem("gothrill_entrance_pending");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    setClosing(false);
    setVisible(true);
    const closeTimer = window.setTimeout(() => setClosing(true), 420);
    const finishTimer = window.setTimeout(() => setVisible(false), 680);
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
      aria-label="Entering GoThrill"
      onAnimationEnd={(event) => {
        if (closing && event.target === event.currentTarget) setVisible(false);
      }}
    >
      <div className="gt-entry-ridge" aria-hidden="true" />
      <div className="gt-entry-lockup">
        <MountainMark className="gt-mountain-mark" />
        <span>GoThrill</span>
      </div>
      <button
        type="button"
        className="gt-entry-skip"
        onClick={() => setVisible(false)}
      >
        Skip intro <span aria-hidden="true">→</span>
      </button>
    </div>
  );
}
