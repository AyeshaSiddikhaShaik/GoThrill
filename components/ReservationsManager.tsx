"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Countdown } from "@/components/Countdown";
import { artworkFor, formatDate, formatTime } from "@/lib/experience";

type Reservation = {
  id: string;
  event_id: string;
  seats: number;
  status: "HELD" | "CONFIRMED" | "CANCELLED" | "EXPIRED";
  expires_at: string;
  created_at: string;
  confirmed_at: string | null;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  venue: string;
  city: string;
  starts_at: string;
};

function confirmationKey(holdId: string): string {
  const keyName = `veil-confirm-${holdId}`;
  const saved = sessionStorage.getItem(keyName);
  if (saved) return saved;
  const key = crypto.randomUUID();
  sessionStorage.setItem(keyName, key);
  return key;
}

export function ReservationsManager() {
  const router = useRouter();
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async () => {
    const response = await fetch("/api/me/reservations");
    const result = await response.json().catch(() => ({}));
    if (response.status === 401) {
      router.replace("/login");
      return;
    }
    if (!response.ok) {
      throw new Error(result.error || "Your bookings could not be loaded.");
    }
    setReservations(result.reservations as Reservation[]);
  }, [router]);

  useEffect(() => {
    let active = true;
    fetch("/api/me/reservations")
      .then(async (response) => {
        const result = await response.json().catch(() => ({}));
        if (response.status === 401) {
          router.replace("/login");
          return;
        }
        if (!response.ok) throw new Error(result.error || "Your bookings could not be loaded.");
        if (active) setReservations(result.reservations as Reservation[]);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Bookings are unavailable.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      refresh().catch((cause: unknown) => {
        setError(cause instanceof Error ? cause.message : "Bookings could not be refreshed.");
      });
    }, 15000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const now = Date.now();
  const activeHolds = reservations.filter(
    (item) => item.status === "HELD" && Date.parse(item.expires_at) > now
  );
  const confirmed = reservations.filter((item) => item.status === "CONFIRMED");
  const inactive = reservations.filter(
    (item) =>
      item.status === "CANCELLED" ||
      item.status === "EXPIRED" ||
      (item.status === "HELD" && Date.parse(item.expires_at) <= now)
  );

  async function confirm(reservation: Reservation) {
    setBusyId(reservation.id);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/holds/${reservation.id}/confirm`, {
        method: "POST",
        headers: { "Idempotency-Key": confirmationKey(reservation.id) }
      });
      const result = await response.json().catch(() => ({}));
      if (response.status === 401) {
        setError("Your session has ended. Sign in again to confirm.");
      } else if (response.status === 410) {
        setNotice("That hold has expired and its seats have been released.");
        await refresh();
      } else if (!response.ok) {
        setError(result.error || "This hold could not be confirmed.");
      } else {
        setNotice(`Booking confirmed · ${result.booking.id}`);
        await refresh();
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Confirmation request failed.");
    } finally {
      setBusyId("");
    }
  }

  async function cancel(reservation: Reservation) {
    setBusyId(reservation.id);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/reservations/${reservation.id}/cancel`, {
        method: "POST"
      });
      const result = await response.json().catch(() => ({}));
      if (response.status === 401) {
        setError("Your session has ended. Sign in again to manage bookings.");
      } else if (!response.ok) {
        setError(result.error || "This booking could not be cancelled.");
      } else {
        setNotice("Booking cancelled. Its seats are available again.");
        await refresh();
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Cancellation request failed.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <main className="page-shell pb-24 pt-12 sm:pt-16">
      <header className="flex flex-col justify-between gap-5 border-b border-white/[0.09] pb-8 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">Your saved moments</p>
          <h1 className="mt-3 font-display text-5xl text-[#f4f2ee] sm:text-6xl">My bookings.</h1>
          <p className="mt-3 text-sm text-slate-400">Holds, confirmed entries, and moments already passed through.</p>
        </div>
        <Link href="/" className="secondary-button w-fit">Find an experience <span className="ml-2">→</span></Link>
      </header>

      {error && <p role="alert" className="mt-6 rounded-lg border border-rose-300/20 bg-rose-300/[0.06] p-4 text-sm text-rose-200">{error}</p>}
      {notice && <p role="status" className="mt-6 rounded-lg border border-cyan-100/20 bg-cyan-100/[0.05] p-4 text-sm text-cyan-50">{notice}</p>}

      {loading ? (
        <div className="mt-8 grid gap-4">
          {[0, 1].map((item) => <div key={item} className="h-48 animate-pulse rounded-xl bg-white/[0.04]" />)}
        </div>
      ) : (
        <div className="mt-9 space-y-12">
          <section>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-3xl text-white">Active holds</h2>
              <span className="font-mono text-xs text-cyan-100">{String(activeHolds.length).padStart(2, "0")}</span>
            </div>
            {activeHolds.length ? (
              <div className="grid gap-4">
                {activeHolds.map((item) => (
                  <article key={item.id} className="glass-panel grid overflow-hidden rounded-xl sm:grid-cols-[220px_1fr]">
                    <div className="min-h-40 bg-cover bg-center" style={{ backgroundImage: `url("${artworkFor(item.title)}")` }} />
                    <div className="flex flex-col justify-between gap-5 p-5 sm:flex-row sm:items-center sm:p-6">
                      <div>
                        <p className="eyebrow">{item.city} / {item.venue}</p>
                        <h3 className="mt-2 font-display text-3xl text-white">{item.title}</h3>
                        <p className="mt-2 text-xs text-slate-400">{formatDate(item.starts_at)} · {formatTime(item.starts_at)}</p>
                        <p className="mt-2 font-mono text-[10px] text-slate-500">{item.seats} SEAT{item.seats === 1 ? "" : "S"} / HOLD {item.id.slice(0, 8).toUpperCase()}</p>
                      </div>
                      <div className="flex shrink-0 flex-col gap-3 sm:items-end">
                        <div className="text-xs text-slate-400">Expires in <Countdown expiresAt={item.expires_at} /></div>
                        <button className="primary-button" disabled={busyId === item.id} onClick={() => confirm(item)}>
                          {busyId === item.id ? "Confirming…" : "Confirm booking"}
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : <p className="rounded-xl border border-dashed border-white/10 px-5 py-7 text-sm text-slate-500">No active holds. The next experience is one step away.</p>}
          </section>

          <section>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-3xl text-white">Confirmed bookings</h2>
              <span className="font-mono text-xs text-cyan-100">{String(confirmed.length).padStart(2, "0")}</span>
            </div>
            {confirmed.length ? (
              <div className="grid gap-4">
                {confirmed.map((item) => (
                  <article key={item.id} className="glass-panel grid overflow-hidden rounded-xl sm:grid-cols-[220px_1fr]">
                    <div className="min-h-40 bg-cover bg-center" style={{ backgroundImage: `url("${artworkFor(item.title)}")` }} />
                    <div className="flex flex-col justify-between gap-5 p-5 sm:flex-row sm:items-center sm:p-6">
                      <div>
                        <p className="eyebrow">{item.category} / {item.city}</p>
                        <h3 className="mt-2 font-display text-3xl text-white">{item.title}</h3>
                        <p className="mt-2 text-xs text-slate-400">{formatDate(item.starts_at)} · {formatTime(item.starts_at)} · {item.venue}</p>
                        <p className="mt-2 font-mono text-[10px] text-slate-500">BOOKING / {item.id.toUpperCase()}</p>
                      </div>
                      <button
                        className="secondary-button shrink-0"
                        disabled={busyId === item.id}
                        onClick={() => cancel(item)}
                      >
                        {busyId === item.id ? "Cancelling…" : "Cancel booking"}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            ) : <p className="rounded-xl border border-dashed border-white/10 px-5 py-7 text-sm text-slate-500">Confirmed bookings will appear here.</p>}
          </section>

          <section>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-3xl text-white">The moments between</h2>
              <span className="font-mono text-xs text-slate-500">{String(inactive.length).padStart(2, "0")}</span>
            </div>
            {inactive.length ? (
              <div className="divide-y divide-white/[0.07] rounded-xl border border-white/[0.08] px-5">
                {inactive.map((item) => (
                  <div key={item.id} className="flex flex-col justify-between gap-2 py-4 sm:flex-row sm:items-center">
                    <div>
                      <p className="text-sm text-slate-300">{item.title}</p>
                      <p className="mt-1 text-xs text-slate-600">{formatDate(item.starts_at)} · {item.seats} seat{item.seats === 1 ? "" : "s"}</p>
                    </div>
                    <span className={`w-fit rounded-full border px-3 py-1 text-[9px] uppercase tracking-[0.16em] ${
                      item.status === "CANCELLED"
                        ? "border-white/10 text-slate-500"
                        : "border-amber-100/15 text-amber-100/65"
                    }`}>
                      {item.status === "HELD" ? "Expired" : item.status.toLowerCase()}
                    </span>
                  </div>
                ))}
              </div>
            ) : <p className="text-sm text-slate-600">Nothing here yet.</p>}
          </section>
        </div>
      )}
    </main>
  );
}
