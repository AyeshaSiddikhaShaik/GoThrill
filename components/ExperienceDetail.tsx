"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AdventureArtwork,
  displayAdventureVenue,
  findAdventure,
  formatRupees
} from "@/components/AdventureArtwork";
import { Countdown } from "@/components/Countdown";
import {
  formatDate,
  formatTime,
  priceForExperience,
  type Experience
} from "@/lib/experience";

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
  reservations?: (Hold & { event_id: string })[];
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
  const [event, setEvent] = useState<Experience | null>(null);
  const [hold, setHold] = useState<Hold | null>(null);
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [seats, setSeats] = useState(1);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<"hold" | "confirm" | null>(null);
  const [message, setMessage] = useState("");
  const [bookingId, setBookingId] = useState("");

  async function loadEvent() {
    const result = await request(`/api/events/${id}`);
    if (!result.response.ok) {
      setMessage(result.data.error || "This experience could not be found.");
      return;
    }
    if (result.data.event) setEvent(result.data.event);
  }

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [result, sessionResult] = await Promise.all([
          request(`/api/events/${id}`),
          request("/api/auth/me")
        ]);
        if (!active) return;
        if (!result.response.ok) {
          setMessage(result.data.error || "This experience could not be found.");
        } else if (result.data.event) {
          setEvent(result.data.event);
        }

        if (sessionResult.response.status === 401) {
          setAuthenticated(false);
          return;
        }
        if (!sessionResult.response.ok) {
          setMessage(sessionResult.data.error || "Your sign-in status could not be checked.");
          return;
        }

        setAuthenticated(true);
        const bookingResult = await request("/api/me/reservations");
        if (!active) return;
        if (bookingResult.response.status === 401) {
          setAuthenticated(false);
          return;
        }
        if (!bookingResult.response.ok) {
          setMessage(bookingResult.data.error || "Your current holds could not be loaded.");
          return;
        }
        const currentHold = bookingResult.data.reservations?.find(
            (reservation) =>
              reservation.event_id === id &&
              reservation.status === "HELD" &&
              Date.parse(reservation.expires_at) > Date.now()
          );
        if (currentHold) {
          setHold(currentHold);
          setSeats(currentHold.seats);
        }
      } catch {
        if (active) setMessage("Connection interrupted. Please try again.");
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    if (!event || hold) return;
    setSeats((current) =>
      event.available_seats > 0
        ? Math.min(current, event.available_seats)
        : 1
    );
  }, [event?.available_seats, hold]);

  useEffect(() => {
    let active = true;
    const timer = window.setInterval(() => {
      request(`/api/events/${id}`)
        .then((result) => {
          if (!active) return;
          if (result.response.ok && result.data.event) {
            setEvent(result.data.event);
          } else if (!result.response.ok) {
            setMessage(result.data.error || "Live availability could not be refreshed.");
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
  }, [id]);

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
        setAuthenticated(false);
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
        setAuthenticated(false);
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
      <main className="gt-detail gt-detail-loading">
        <div className="gt-loading-art" aria-label="Loading experience details" />
      </main>
    );
  }
  if (!event) {
    return (
      <main className="gt-detail gt-empty">
        <p role="alert">{message || "Experience unavailable."}</p>
        <Link href="/" className="gt-button gt-button-secondary">Back to adventures</Link>
      </main>
    );
  }

  const isExpired = hold ? Date.parse(hold.expires_at) <= Date.now() : false;
  const noSeats = event.available_seats < 1;
  const activity = findAdventure(event.title, event.category);
  const price = priceForExperience(event);
  const displayedSeats = hold?.seats ?? Math.min(seats, event.available_seats);

  return (
    <main className="gt-detail">
      <Link href="/experiences" className="gt-back-link">
        <span aria-hidden="true">←</span> All adventures
      </Link>
      <div className="gt-detail-layout">
        <article className="gt-detail-card">
          <div className="gt-detail-hero">
            <AdventureArtwork title={event.title} category={event.category} />
            <span className="gt-tag gt-detail-category">{event.category}</span>
            <p className="gt-reference">SESSION · {event.id.slice(0, 8).toUpperCase()}</p>
          </div>
          <div className="gt-detail-copy">
            <p className="gt-eyebrow">{event.city} <span aria-hidden="true">/</span> {displayAdventureVenue(event.venue)}</p>
            <h1>{event.title}</h1>
            <p className="gt-detail-subtitle">{event.subtitle}</p>
            <p className="gt-detail-description">{event.description || event.subtitle}</p>
            <div className="gt-detail-facts">
              <div>
                <span>Date</span>
                <strong>{formatDate(event.starts_at)}</strong>
              </div>
              <div>
                <span>Start time · UTC</span>
                <strong>{formatTime(event.starts_at)}</strong>
              </div>
              <div>
                <span>Location</span>
                <strong>{displayAdventureVenue(event.venue)}, {event.city}</strong>
              </div>
              <div>
                <span>Indicative duration</span>
                <strong>{activity?.duration ?? "Confirm with the operator"}</strong>
              </div>
            </div>
            {activity && (
              <p className="gt-price-disclaimer">
                Listed rate and indicative duration; confirm current details with the operator.
              </p>
            )}
          </div>
        </article>

        <aside className="gt-booking-console">
          <p className="gt-eyebrow">Live session availability</p>
          <div className="gt-seat-summary">
            <div>
              <strong>{event.available_seats}</strong>
              <span>seats available</span>
            </div>
            <p>{event.total_capacity} total</p>
          </div>

          {price !== undefined && (
            <div className="gt-price-estimate">
              <span>
                {formatRupees(price)} <small>per person</small>
              </span>
              {displayedSeats > 1 && (
                <strong>
                  {formatRupees(price * displayedSeats)}
                  <small> estimate for {displayedSeats} seats</small>
                </strong>
              )}
            </div>
          )}

            {bookingId && authenticated && (
              <div className="gt-confirmed-ticket" role="status">
                <span>Booking confirmed</span>
                <strong className="gt-reference">{bookingId}</strong>
                <Link href="/reservations">
                  View my bookings <span aria-hidden="true">→</span>
                </Link>
              </div>
            )}

            {authenticated ? hold ? (
              <div className="gt-hold-panel">
                <div className="gt-hold-row">
                  <span>Requested seats held</span>
                  <strong>{hold.seats}</strong>
                </div>
                {price !== undefined && hold.seats > 1 && (
                  <p className="gt-booking-price">
                    Total estimate: {formatRupees(price * hold.seats)}
                  </p>
                )}
                <div className="gt-hold-row">
                  <span>Hold expires in</span>
                  <Countdown expiresAt={hold.expires_at} />
                </div>
                <p className="gt-reference">HOLD · {hold.id}</p>
                <button
                  className="gt-button gt-button-full"
                  disabled={busy !== null || isExpired}
                  onClick={confirmHold}
                >
                  {busy === "confirm" ? "Confirming…" : isExpired ? "Hold expired" : "Confirm booking"}
                </button>
                <button
                  className="gt-text-button"
                  onClick={() => setHold(null)}
                  disabled={busy !== null}
                >
                  Keep browsing · hold remains active
                </button>
              </div>
            ) : (
              <>
                <label className="gt-seat-select">
                  Requested seat quantity
                  <select
                    className="gt-input"
                    value={seats}
                    onChange={(change) => setSeats(Number(change.target.value))}
                    disabled={noSeats}
                  >
                    {noSeats ? (
                      <option value={1}>No seats available</option>
                    ) : (
                      Array.from({ length: event.available_seats }, (_, index) => index + 1).map((count) => (
                        <option key={count} value={count}>{count} {count === 1 ? "seat" : "seats"}</option>
                      ))
                    )}
                  </select>
                </label>
                <button className="gt-button gt-button-full" onClick={placeHold} disabled={busy !== null || noSeats}>
                  {busy === "hold" ? "Holding seats…" : busy === "confirm" ? "Updating availability…" : noSeats ? "Fully reserved" : "Hold seats"}
                </button>
                <p className="gt-booking-hint">
                  A temporary hold reserves these seats. Confirm before the countdown ends.
                </p>
              </>
            ) : (
              <div className="gt-signin-booking">
                <p>
                  {authenticated === false
                    ? "Sign in to select seats and place a timed hold."
                    : "Your sign-in status could not be verified yet."}
                </p>
                <Link href="/login" className="gt-button gt-button-full">
                  Sign in to book <span aria-hidden="true">→</span>
                </Link>
              </div>
            )}

            {message && (
              <p role="status" className="gt-notice">
                {message}
              </p>
            )}
        </aside>
      </div>
      <p className="gt-detail-footnote">Session details are shown as supplied by the event listing.</p>
    </main>
  );
}
