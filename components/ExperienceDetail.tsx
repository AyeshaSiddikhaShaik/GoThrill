"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AdventureArtwork,
  displayAdventureVenue,
  findAdventure,
  formatRupees
} from "@/components/AdventureArtwork";
import { BookingCheckout } from "@/components/BookingCheckout";
import { Countdown } from "@/components/Countdown";
import { GoThrillLogo } from "@/components/GoThrillLogo";
import { bookingReference, paymentMethodLabel, type BookingDetails } from "@/lib/booking";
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
  events?: Experience[];
  hold?: Hold;
  booking?: {
    id: string;
    seats: number;
    contact_name?: string | null;
    contact_mobile?: string | null;
    coupon_code?: string | null;
    discount_inr?: number;
    payment_method?: string | null;
  };
  sms?: { status: string; message: string } | null;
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
  const [sessions, setSessions] = useState<Experience[]>([]);
  const [selectedDate, setSelectedDate] = useState("");
  const [hold, setHold] = useState<Hold | null>(null);
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [seats, setSeats] = useState(1);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<"hold" | "confirm" | null>(null);
  const [message, setMessage] = useState("");
  const [referenceCopyMessage, setReferenceCopyMessage] = useState("");
  const [receipt, setReceipt] = useState<{
    id: string;
    seats: number;
    contact_name: string;
    contact_mobile: string;
    coupon_code: string;
    discount_inr: number;
    payment_method: string;
    sms_status: string;
    sms_message: string;
  } | null>(null);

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
        const [result, sessionResult, sessionsResult] = await Promise.all([
          request(`/api/events/${id}`),
          request("/api/auth/me"),
          request("/api/events")
        ]);
        if (!active) return;
        if (!result.response.ok) {
          setMessage(result.data.error || "This experience could not be found.");
        } else if (result.data.event) {
          setEvent(result.data.event);
          const current = result.data.event;
          setSelectedDate(new Date(current.starts_at).toISOString().slice(0, 10));
          if (sessionsResult.response.ok) {
            const activity = findAdventure(current.title, current.category);
            const availableSessions = sessionsResult.data.events ?? [];
            setSessions(
              availableSessions
                .filter((session) =>
                  activity
                    ? findAdventure(session.title, session.category)?.id === activity.id
                    : session.id === current.id
                )
                .sort((left, right) =>
                  Date.parse(left.starts_at) - Date.parse(right.starts_at)
                )
            );
          } else {
            setSessions([current]);
          }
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
      Promise.all([request(`/api/events/${id}`), request("/api/events")])
        .then(([result, sessionsResult]) => {
          if (!active) return;
          if (result.response.ok && result.data.event) {
            setEvent(result.data.event);
            if (sessionsResult.response.ok && sessionsResult.data.events) {
              const activity = findAdventure(result.data.event.title, result.data.event.category);
              setSessions(
                sessionsResult.data.events
                  .filter((session) =>
                    activity
                      ? findAdventure(session.title, session.category)?.id === activity.id
                      : session.id === result.data.event?.id
                  )
                  .sort((left, right) =>
                    Date.parse(left.starts_at) - Date.parse(right.starts_at)
                  )
              );
            }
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
    setReceipt(null);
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

  async function confirmHold(details: BookingDetails) {
    if (!hold) return;
    setBusy("confirm");
    setMessage("");
    try {
      const result = await request(`/api/holds/${hold.id}/confirm`, {
        headers: { "Idempotency-Key": idempotencyKey(hold.id) },
        method: "POST",
        body: JSON.stringify({ booking_details: details })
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
      setReceipt({
        id: result.data.booking.id,
        seats: result.data.booking.seats ?? hold.seats,
        contact_name: result.data.booking.contact_name ?? details.contact_name,
        contact_mobile: result.data.booking.contact_mobile ?? details.contact_mobile,
        coupon_code: result.data.booking.coupon_code ?? details.coupon_code,
        discount_inr: result.data.booking.discount_inr ?? 0,
        payment_method: result.data.booking.payment_method ?? details.payment_method,
        sms_status: result.data.sms?.status ?? "NOT_CONFIGURED",
        sms_message: result.data.sms?.message ?? "Confirmation SMS sent."
      });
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
  const sessionDates = Array.from(new Set(
    sessions.map((session) => new Date(session.starts_at).toISOString().slice(0, 10))
  ));
  const sessionsOnSelectedDate = sessions.filter(
    (session) => new Date(session.starts_at).toISOString().slice(0, 10) === selectedDate
  );

  async function copyBookingReference(id: string) {
    try {
      await navigator.clipboard.writeText(bookingReference(id));
      setReferenceCopyMessage("Booking reference copied.");
    } catch {
      setReferenceCopyMessage("Could not copy the booking reference. Please select it to copy.");
    }
  }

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
            <div className="gt-detail-trust" aria-label="Before you go">
              <span><strong>Guide &amp; credentials</strong>Confirm the operator’s local experience and certifications.</span>
              <span><strong>Gear &amp; briefing</strong>Check included safety equipment and briefing with the organizer.</span>
              <span><strong>Explorer reviews</strong>Verified ratings will appear when review data is available.</span>
            </div>
            <div className="gt-detail-facts">
              <div>
                <span>Date</span>
                <strong>{formatDate(event.starts_at)}</strong>
              </div>
              <div>
                <span>Start time</span>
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
          {!hold && sessions.length > 0 && (
            <section className="gt-session-picker" aria-label="Choose a published session date and time">
              <div className="gt-session-picker-heading">
                <strong>Choose a date &amp; time</strong>
                <span>Published sessions only</span>
              </div>
              <div className="gt-date-strip">
                {sessionDates.slice(0, 6).map((date) => (
                  <button
                    type="button"
                    className={date === selectedDate ? "active" : ""}
                    key={date}
                    onClick={() => setSelectedDate(date)}
                  >
                    <span>{new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`))}</span>
                    <strong>{new Intl.DateTimeFormat("en", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`))}</strong>
                  </button>
                ))}
              </div>
              <label className="gt-form-field gt-calendar-picker">
                Browse calendar
                <input className="gt-input" type="date" value={selectedDate} onChange={(change) => setSelectedDate(change.target.value)} />
              </label>
              <div className="gt-time-slots">
                {sessionsOnSelectedDate.length ? sessionsOnSelectedDate.map((session) => (
                  <Link
                    key={session.id}
                    href={`/experiences/${session.id}`}
                    className={`gt-time-slot${session.id === id ? " active" : ""}${session.available_seats < 1 ? " sold-out" : ""}`}
                    aria-current={session.id === id ? "true" : undefined}
                  >
                    <span>{formatTime(session.starts_at)}</span>
                    <small>{session.city} · {session.available_seats > 0 ? `${session.available_seats} seats left` : "Fully booked"}</small>
                  </Link>
                )) : (
                  <p>No published sessions on this date. Choose a highlighted date to see live slots.</p>
                )}
              </div>
            </section>
          )}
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
                {isExpired ? (
                  <p className="gt-notice">This hold has expired; its seats will be released.</p>
                ) : (
                  <BookingCheckout
                    seats={hold.seats}
                    price={price}
                    startsAt={event.starts_at}
                    busy={busy !== null}
                    onConfirm={(details) => void confirmHold(details)}
                  />
                )}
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
      {receipt && (
        <div className="gt-receipt-backdrop" role="presentation">
          <section className="gt-receipt" role="dialog" aria-modal="true" aria-labelledby="gt-receipt-title">
            <div className="gt-receipt-brand">
              <GoThrillLogo className="gt-receipt-logo" />
              <span><strong>Go<span>Thrill</span></strong><small>BOOK THE BOLD STUFF.</small></span>
            </div>
            <p className="gt-receipt-kicker">Your next story starts now</p>
            <h2 id="gt-receipt-title">Booking confirmed.<br /><em>You’re all set!</em></h2>
            <p className="gt-receipt-seat-count">Your booking of {receipt.seats} {receipt.seats === 1 ? "seat" : "seats"} is confirmed</p>
            <div className="gt-receipt-reference">
              <span>BOOKING REFERENCE</span>
              <strong>{bookingReference(receipt.id)}</strong>
              <button type="button" onClick={() => void copyBookingReference(receipt.id)}>Copy reference</button>
              {referenceCopyMessage && <small role="status">{referenceCopyMessage}</small>}
            </div>
            <dl className="gt-receipt-details">
              <div><dt>Adventure</dt><dd>{event.title}</dd></div>
              <div><dt>Date &amp; time</dt><dd>{formatDate(event.starts_at)} · {formatTime(event.starts_at)}</dd></div>
              <div><dt>Explorer</dt><dd>{receipt.contact_name} · {receipt.contact_mobile}</dd></div>
              <div><dt>Applied discount</dt><dd>{receipt.coupon_code ? `${receipt.coupon_code} · −${formatRupees(receipt.discount_inr)}` : "No offer applied"}</dd></div>
              <div><dt>Payment status</dt><dd>Simulated Payment Confirmed</dd></div>
              <div><dt>Total payable · simulated</dt><dd>{price === undefined ? "Confirm with organizer" : formatRupees(Math.max(0, price * receipt.seats - receipt.discount_inr))}</dd></div>
            </dl>
            {receipt.sms_status.toLowerCase() === "sent" && (
              <p className="gt-receipt-sms" role="status"><strong>SMS · sent</strong><span>{receipt.sms_message}</span></p>
            )}
            <p className="gt-receipt-disclaimer">No online payment was taken. Any amount shown is a demo estimate.</p>
            <div className="gt-receipt-actions">
              <Link href="/reservations" className="gt-button">View my bookings <span aria-hidden="true">→</span></Link>
              <button type="button" className="gt-text-button" onClick={() => setReceipt(null)}>Done</button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
