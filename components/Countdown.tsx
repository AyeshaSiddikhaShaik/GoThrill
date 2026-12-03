"use client";

import { useEffect, useState } from "react";

export function Countdown({ expiresAt }: { expiresAt: string }) {
  const [remaining, setRemaining] = useState(() =>
    Math.max(0, Date.parse(expiresAt) - Date.now())
  );

  useEffect(() => {
    const update = () =>
      setRemaining(Math.max(0, Date.parse(expiresAt) - Date.now()));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [expiresAt]);

  const seconds = Math.ceil(remaining / 1000);
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;

  return (
    <span className="font-mono text-sm tabular-nums text-cyan-100" aria-live="off">
      {String(minutes).padStart(2, "0")}:{String(rest).padStart(2, "0")}
    </span>
  );
}
