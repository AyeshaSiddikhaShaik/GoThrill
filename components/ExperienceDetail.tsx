"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Countdown } from "@/components/Countdown";
import type { Experience } from "@/lib/experience";
import { artworkFor, formatDate, formatTime } from "@/lib/experience";

type Hold = {
  id: string;
  seats: number;
  status: string;
  expires_at: string;
};

type ApiBody = {
  error?: string;
  event?: Experience;
  hold?: Hold;
  booking?: { id: string };
};

type ApiResult = {
  response: Response;
  data: ApiBody;
};

async function request(path: string, options?: RequestInit): Promise<ApiResult> {
  const response = await fetch(path, options);
  const data = await response.json().catch(() => ({}));
  return { response, data };
}

function idempotencyKey(holdId: string): string {
  const keyName = `veil-confirm-${holdId}`;
  const saved = sessionStorage.getItem(keyName);
  if (saved) return saved;
  const key = crypto.randomUUID();
  sessionStorage.setItem(keyName, key);
  return key;
}

export function ExperienceDetail({ id }: { id: string }) {
  const router = useRouter();
  const [event, setEvent] = useState<Experience | null>(null);
  const [hold, setHold] = useState<Hold | null>(null);
  const [seats, setSeats] = useState(1);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<"hold" | "confirm" | null>(null);
  const [message, setMessage] = useState("");
  const [bookingId, setBookingId] = useState("");

  async function loadEvent() {
    const result = await request(`/api/events/${id}`);
    if (result.response.status === 401) {
      router.replace("/login");
      return;
    }
    if (!result.response.ok) {
      setMessage(result.data.error || "This experience could not be found.");
      return;
    }
    if (result.data.event) setEvent(result.data.event);
  }

  useEffect(() => {
    let active = true;
    Promise.all([
      request(`/api/events/${id}`),
      request("/api/me/reservations")
    ])
      .then(([result, bookingResult]) => {
        if (!active) return;
        if (result.response.status === 401) {
          router.replace("/login");
          return;
        }
        if (!result.response.ok) {
          setMessage(result.data.error || "This experience could not be found.");
          return;
        }
        if (result.data.event) setEvent(result.data.event);
        if (bookingResult.response.status === 401) {
          router.replace("/login");
          return;
        }
        if (bookingResult.response.ok) {
          const currentHold = (
            bookingResult.data as { reservations?: (Hold & { event_id: string })[] }
          ).reservations?.find(
            (reservation) =>
              reservation.event_id === id &&
              reservation.status === "HELD" &&
              Date.parse(reservation.expires_at) > Date.now()
          );
          if (currentHold) {
            setHold(currentHold);
            setSeats(currentHold.seats);
          }
        }
      })
      .catch(() => {
        if (active) setMessage("Connection interrupted. Please try again.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, router]);

  useEffect(() => {
    let active = true;
    const timer = window.setInterval(() => {
      request(`/api/events/${id}`)
        .then((result) => {
          if (!active) return;
          if (result.response.status === 401) {
            router.replace("/login");
          } else if (result.response.ok && result.data.event) {
            setEvent(result.data.event);
          }
        })
        .catch(() => {
          if (active) setMessage("Live availability could not be refreshed.");
        });
    }, 15000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [id, router]);

  async function placeHold() {
    setBusy("hold");
    setMessage("");
    setBookingId("");
    try {
      const result = await request(`/api/events/${id}/holds`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ seats })
      });
      if (result.response.status === 401) {
        setMessage("Your session has ended. Sign in again to hold seats.");
        return;
      }
      if (!result.response.ok) {
        setMessage(
          result.response.status === 409
            ? "Those seats are no longer available. Please choose another amount."
            : result.data.error || "We couldn't place that hold."
        );
        await loadEvent();
        return;
      }
      if (!result.data.hold) {
        setMessage("The server did not return hold details.");
        return;
      }
      setHold(result.data.hold);
      setMessage("Your seats are held. Confirm before the countdown ends.");
      try {
        await loadEvent();
      } catch {
        setMessage("Your hold is active, but the latest availability could not be refreshed.");
      }
    } catch {
      setMessage("Connection interrupted. Your hold may not have been placed.");
    } finally {
      setBusy(null);
    }
  }

  async function confirmHold() {
    if (!hold) return;
    setBusy("confirm");
    setMessage("");
    try {
      const result = await request(`/api/holds/${hold.id}/confirm`, {
        headers: { "Idempotency-Key": idempotencyKey(hold.id) },
        method: "POST"
      });
      if (result.response.status === 401) {
        setMessage("Your session has ended. Sign in again to confirm.");
        return;
      }
      if (result.response.status === 410) {
        setHold(null);
        setMessage("This hold has expired. Your seats have been released.");
        await loadEvent();
        return;
      }
      if (!result.response.ok) {
        setMessage(
          result.response.status === 409
            ? "This hold cannot be confirmed with that request. Refresh your bookings."
            : result.data.error || "We couldn't confirm this hold."
        );
        return;
      }
      setHold(null);
      if (!result.data.booking?.id) {
        setMessage("The server confirmed the request but returned no booking reference.");
        return;
      }
      setBookingId(result.data.booking.id);
      setMessage("Your booking is confirmed. Your place is waiting.");
      await loadEvent();
    } catch {
      setMessage("Connection interrupted. Retry confirmation to safely check your booking.");
    } finally {
      setBusy(null);
    }
  }

  if (loading) {
    return (
      <main className="page-shell py-16">
        <div className="aspect-[2/1] animate-pulse rounded-xl bg-white/[0.04]" />
      </main>
    );
  }
  if (!event) {
    return (
      <main className="page-shell py-20">
        <p role="alert" className="text-rose-200">{message || "Experience unavailable."}</p>
        <Link href="/" className="secondary-button mt-6">Back to experiences</Link>
      </main>
    );
  }

  const isExpired = hold ? Date.parse(hold.expires_at) <= Date.now() : false;
  const noSeats = event.available_seats < 1;

  return (
    <main className="page-shell pb-24 pt-8 sm:pt-12">
      <Link href="/" className="mb-6 inline-flex text-xs text-slate-400 transition hover:text-cyan-100">
        <span aria-hidden="true" className="mr-2">←</span> All experiences
      </Link>
      <div className="grid gap-8 lg:grid-cols-[1.35fr_0.65fr]">
        <article className="overflow-hidden rounded-2xl border border-white/[0.09] bg-[#090d15]">
          <div
            className="relative aspect-[1.55] min-h-64 bg-cover bg-center sm:aspect-[1.8]"
            style={{ backgroundImage: `url("${artworkFor(event.title)}")` }}
            role="img"
            aria-label={`Architectural light artwork for ${event.title}`}
          >
            <div className="absolute inset-0 bg-gradient-to-t from-[#090d15] via-transparent to-black/10" />
            <span className="absolute left-6 top-6 rounded-full border border-white/15 bg-black/35 px-3 py-1.5 text-[10px] uppercase tracking-[0.17em] text-slate-100 backdrop-blur-md">
              {event.category}
            </span>
            <p className="absolute bottom-5 left-6 font-mono text-[10px] tracking-[0.2em] text-cyan-50/80">
              EXPERIENCE / {event.id.slice(0, 8).toUpperCase()}
            </p>
          </div>
          <div className="px-6 pb-8 sm:px-10 sm:pb-10">
            <p className="eyebrow">{event.city} <span className="text-slate-600">/</span> {event.venue}</p>
            <h1 className="mt-4 max-w-3xl font-display text-5xl leading-[0.98] text-[#f3f1ec] sm:text-7xl">
              {event.title}
            </h1>
            <p className="mt-4 text-base text-cyan-50/75">{event.subtitle}</p>
            <p className="mt-7 max-w-2xl whitespace-pre-line text-sm leading-7 text-slate-400">
              {event.description || event.subtitle}
            </p>
            <div className="mt-9 grid gap-5 border-t border-white/[0.08] pt-6 sm:grid-cols-3">
              <div>
                <p className="eyebrow">Date</p>
                <p className="mt-2 text-sm text-slate-200">{formatDate(event.starts_at)}</p>
              </div>
              <div>
                <p className="eyebrow">Entry time · UTC</p>
                <p className="mt-2 font-mono text-sm text-slate-200">{formatTime(event.starts_at)}</p>
              </div>
              <div>
                <p className="eyebrow">Location</p>
                <p className="mt-2 text-sm text-slate-200">{event.venue}, {event.city}</p>
              </div>
            </div>
          </div>
        </article>

        <aside className="h-fit lg:sticky lg:top-32">
          <div className="glass-panel rounded-2xl p-6 sm:p-7">
            <p className="eyebrow">Your passage</p>
            <div className="mt-5 flex items-end justify-between border-b border-white/[0.08] pb-5">
              <div>
                <p className="font-display text-4xl text-white">{event.available_seats}</p>
                <p className="mt-1 text-xs text-slate-500">seats remaining</p>
              </div>
              <p className="font-mono text-xs text-slate-500">
                OF {String(event.total_capacity).padStart(2, "0")}
              </p>
            </div>

            {bookingId && (
              <div className="mt-5 rounded-lg border border-emerald-200/20 bg-emerald-100/[0.05] p-4">
                <p className="text-sm text-emerald-100">Booking confirmed</p>
                <p className="mt-2 break-all font-mono text-[10px] text-emerald-100/60">{bookingId}</p>
                <Link href="/reservations" className="mt-3 inline-block text-xs text-cyan-100 underline underline-offset-4">
                  View my bookings
                </Link>
              </div>
            )}

            {hold ? (
              <div className="mt-5 rounded-xl border border-cyan-100/20 bg-cyan-100/[0.045] p-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs uppercase tracking-[0.14em] text-cyan-50">Seats held</p>
                  <span className="font-mono text-sm text-cyan-50">{hold.seats}</span>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-cyan-50/10 pt-4">
                  <span className="text-xs text-slate-400">Time remaining</span>
                  <Countdown expiresAt={hold.expires_at} />
                </div>
                <p className="mt-3 break-all font-mono text-[9px] leading-5 text-slate-600">
                  HOLD / {hold.id}
                </p>
                <button
                  className="primary-button mt-4 w-full"
                  disabled={busy !== null || isExpired}
                  onClick={confirmHold}
                >
                  {busy === "confirm" ? "Confirming…" : isExpired ? "Hold expired" : "Confirm booking"}
                  <span aria-hidden="true">→</span>
                </button>
                <button
                  className="mt-4 w-full text-center text-xs text-slate-500 hover:text-slate-200"
                  onClick={() => setHold(null)}
                  disabled={busy !== null}
                >
                  Keep browsing · hold remains active
                </button>
              </div>
            ) : (
              <>
                <label className="mt-6 block text-xs text-slate-400">
                  Number of seats
                  <select
                    className="input-dark mt-2"
                    value={seats}
                    onChange={(change) => setSeats(Number(change.target.value))}
                    disabled={noSeats}
                  >
                    {Array.from(
                      { length: Math.min(8, event.available_seats) },
                      (_, index) => index + 1
                    ).map((count) => (
                      <option key={count} value={count}>{count} {count === 1 ? "seat" : "seats"}</option>
                    ))}
                  </select>
                </label>
                <button className="primary-button mt-4 w-full" onClick={placeHold} disabled={busy !== null || noSeats}>
                  {busy === "hold" ? "Holding seats…" : busy === "confirm" ? "Updating availability…" : noSeats ? "Fully reserved" : "Hold seats"}
                  {!noSeats && <span aria-hidden="true">→</span>}
                </button>
                <p className="mt-4 text-center text-[10px] leading-5 text-slate-500">
                  A timed hold reserves these seats. Confirm before it expires.
                </p>
              </>
            )}

            {message && (
              <p role="status" className="mt-5 rounded-lg border border-white/[0.08] bg-black/20 px-3 py-3 text-xs leading-5 text-slate-300">
                {message}
              </p>
            )}
          </div>
          <p className="mt-4 px-2 text-center text-[9px] uppercase tracking-[0.16em] text-slate-600">
            A fictional VEIL demonstration experience
          </p>
        </aside>
      </div>
    </main>
  );
}
