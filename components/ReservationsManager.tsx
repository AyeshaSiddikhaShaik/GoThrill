"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  AdventureArtwork,
  displayAdventureVenue,
  formatRupees,
} from "@/components/AdventureArtwork";
import { Countdown } from "@/components/Countdown";
import {
  formatDate,
  formatTime,
  isRetiredDemoExperience,
  priceForExperience
} from "@/lib/experience";
import { bookingReference, paymentMethodLabel } from "@/lib/booking";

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
  price_inr: number | null;
  event_cancelled_at: string | null;
  refund_status: "NONE" | "ELIGIBLE" | "REQUESTED";
  refund_requested_at: string | null;
  discount_inr: number;
  coupon_code: string | null;
  payment_method: string | null;
};

function activityPriceLine(reservation: Reservation): string | null {
  const unitPrice = priceForExperience(reservation);
  if (unitPrice === undefined) return null;
  const subtotal = unitPrice * reservation.seats;
  const discount = Math.min(subtotal, Math.max(0, reservation.discount_inr ?? 0));
  const payable = subtotal - discount;
  return [
    `${formatRupees(unitPrice)} / person`,
    `${reservation.seats} seat${reservation.seats === 1 ? "" : "s"} · ${formatRupees(subtotal)} subtotal`,
    ...(discount > 0 ? [`${reservation.coupon_code || "Offer"} −${formatRupees(discount)}`] : []),
    `Total payable · ${formatRupees(payable)}`
  ].join(" · ");
}

function refundableAmount(reservation: Reservation): string {
  const unitPrice = priceForExperience(reservation);
  if (unitPrice === undefined) return "confirm with organizer";
  return formatRupees(Math.max(
    0,
    unitPrice * reservation.seats - (reservation.discount_inr ?? 0)
  ));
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

  const goThrillReservations = reservations.filter((item) =>
    !isRetiredDemoExperience(item.title) &&
    item.category.toLowerCase() !== "demo" &&
    !item.category.toLowerCase().includes("test") &&
    !item.title.toLowerCase().includes("smoke test")
  );
  const now = Date.now();
  const activeHolds = goThrillReservations.filter(
    (item) => item.status === "HELD" && Date.parse(item.expires_at) > now
  );
  const confirmed = goThrillReservations.filter((item) => item.status === "CONFIRMED");
  const inactive = goThrillReservations.filter(
    (item) =>
      item.status === "CANCELLED" ||
      item.status === "EXPIRED" ||
      (item.status === "HELD" && Date.parse(item.expires_at) <= now)
  );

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

  async function claimRefund(reservation: Reservation) {
    setBusyId(reservation.id);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/me/reservations/${reservation.id}/refund`, {
        method: "POST"
      });
      const result = await response.json().catch(() => ({}));
      if (response.status === 401) {
        setError("Your session has ended. Sign in again to request a refund.");
      } else if (!response.ok) {
        setError(result.error || "This refund request could not be recorded.");
      } else {
        setNotice(
          result.already_requested
            ? "A refund request is already recorded for this booking."
            : "Your refund request was recorded. The stated policy targets processing within 3–5 business days; this demo does not process a payment transfer."
        );
        await refresh();
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Refund request failed.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <main className="gt-reservations">
      <header className="gt-page-heading">
        <div>
          <p className="gt-eyebrow">Your next story, on record</p>
          <h1>My bookings.</h1>
          <p>Manage timed holds, confirmed tickets, and past reservations.</p>
        </div>
        <Link href="/" className="gt-button gt-button-secondary">Find an adventure <span aria-hidden="true">→</span></Link>
      </header>

      {error && <p role="alert" className="gt-notice gt-notice-error">{error}</p>}
      {notice && <p role="status" className="gt-notice gt-notice-success">{notice}</p>}

      {loading ? (
        <div className="gt-booking-list" aria-label="Loading bookings">
          {[0, 1].map((item) => <div key={item} className="gt-pass-skeleton" />)}
        </div>
      ) : (
        <div className="gt-reservation-sections">
          <section className="gt-reservation-section">
            <header className="gt-section-heading">
              <div><p className="gt-eyebrow">Time-sensitive</p><h2>Active holds</h2></div>
              <span className="gt-section-count">{String(activeHolds.length).padStart(2, "0")}</span>
            </header>
            {activeHolds.length ? (
              <div className="gt-booking-list">
                {activeHolds.map((item) => (
                  <article key={item.id} className="gt-pass-card">
                    <AdventureArtwork title={item.title} category={item.category} className="gt-pass-art" />
                    <div className="gt-pass-copy">
                      <p className="gt-eyebrow">{item.city} · {displayAdventureVenue(item.venue)}</p>
                      <h3>{item.title}</h3>
                      <p className="gt-pass-date">{formatDate(item.starts_at)} · {formatTime(item.starts_at)}</p>
                      <p className="gt-reference">{item.seats} seat{item.seats === 1 ? "" : "s"} · HOLD {item.id.slice(0, 8).toUpperCase()}</p>
                      {activityPriceLine(item) && (
                        <p className="gt-pass-price">{activityPriceLine(item)}</p>
                      )}
                    </div>
                    <div className="gt-pass-actions">
                      <p>Expires in <Countdown expiresAt={item.expires_at} /></p>
                      <Link className="gt-button" href={`/experiences/${item.event_id}`}>
                        Add details &amp; confirm <span aria-hidden="true">→</span>
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <p className="gt-empty-inline">No active holds. Choose an adventure to get started.</p>
            )}
          </section>

          <section className="gt-reservation-section">
            <header className="gt-section-heading">
              <div><p className="gt-eyebrow">Your tickets</p><h2>Confirmed bookings</h2></div>
              <span className="gt-section-count">{String(confirmed.length).padStart(2, "0")}</span>
            </header>
            {confirmed.length ? (
              <div className="gt-booking-list">
                {confirmed.map((item) => (
                  <article key={item.id} className="gt-pass-card">
                    <AdventureArtwork title={item.title} category={item.category} className="gt-pass-art" />
                    <div className="gt-pass-copy">
                      <p className="gt-eyebrow">{item.category} · {item.city}</p>
                      <h3>{item.title}</h3>
                      <p className="gt-pass-date">{formatDate(item.starts_at)} · {formatTime(item.starts_at)} · {displayAdventureVenue(item.venue)}</p>
                      <p className="gt-reference">BOOKING · {bookingReference(item.id)}</p>
                      {activityPriceLine(item) && (
                        <p className="gt-pass-price">{activityPriceLine(item)}</p>
                      )}
                      {item.payment_method && (
                        <p className="gt-refund-status">Payment status · Simulated Payment Confirmed</p>
                      )}
                      {item.event_cancelled_at && (
                        <div className="gt-refund-summary">
                          <p className="gt-refund-status">
                            Session cancelled by organizer ·{" "}
                            {item.refund_status === "REQUESTED"
                              ? "Refund Processed (Simulated)"
                              : "Refund Eligible"}
                          </p>
                          <ol className="gt-refund-progress" aria-label="Refund request status">
                            <li className="complete">Refund Eligible</li>
                            <li className={item.refund_status === "REQUESTED" ? "complete" : ""}>Refund Requested</li>
                            <li className={item.refund_status === "REQUESTED" ? "complete" : ""}>Refund Processed (Simulated)</li>
                          </ol>
                          <p className="gt-refund-estimate">
                            Refund amount:{" "}
                            {refundableAmount(item)}
                            {" "}· destination: {paymentMethodLabel(item.payment_method)}
                            {" "}· timeline: 3–5 business days (simulated; no transfer)
                          </p>
                        </div>
                      )}
                    </div>
                    <div className="gt-pass-actions">
                      {item.event_cancelled_at ? (
                        <>
                          <span className="gt-status-refund">Session cancelled</span>
                          {item.refund_status === "ELIGIBLE" ? (
                            <button
                              className="gt-button"
                              disabled={busyId === item.id}
                              onClick={() => void claimRefund(item)}
                            >
                              {busyId === item.id ? "Submitting…" : "Request refund"}
                            </button>
                          ) : (
                            <span className="gt-refund-timeline">Refund Processed (Simulated) · 3–5 business days · no transfer</span>
                          )}
                        </>
                      ) : (
                        <>
                          <span className="gt-status-confirmed">Confirmed · {item.seats} seat{item.seats === 1 ? "" : "s"}</span>
                          <button
                            className="gt-button gt-button-secondary"
                            disabled={busyId === item.id}
                            onClick={() => void cancel(item)}
                          >
                            {busyId === item.id ? "Cancelling…" : "Cancel booking"}
                          </button>
                        </>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <p className="gt-empty-inline">Confirmed bookings will appear here.</p>
            )}
          </section>

          <section className="gt-reservation-section">
            <header className="gt-section-heading">
              <div><p className="gt-eyebrow">Reservation history</p><h2>Expired &amp; cancelled</h2></div>
              <span className="gt-section-count">{String(inactive.length).padStart(2, "0")}</span>
            </header>
            {inactive.length ? (
              <div className="gt-history-list">
                {inactive.map((item) => (
                  <div key={item.id} className="gt-history-row">
                    <div>
                      <strong>{item.title}</strong>
                      <span>{formatDate(item.starts_at)} · {item.seats} seat{item.seats === 1 ? "" : "s"}</span>
                    </div>
                    <span className={`gt-status gt-status-${item.status.toLowerCase()}`}>
                      {item.status === "HELD" ? "Expired" : item.status.toLowerCase()}
                    </span>
                    {item.status === "CANCELLED" && item.refund_status !== "NONE" && (
                      <div className="gt-history-refund">
                        <strong className="gt-status-refund">
                          {item.refund_status === "REQUESTED"
                            ? "Refund Processed (Simulated)"
                            : "Refund Eligible"}
                        </strong>
                        <span className="gt-refund-estimate">
                          Refund amount:{" "}
                          {refundableAmount(item)}
                          {" "}· 3–5 business days · no transfer
                        </span>
                        {item.refund_status === "ELIGIBLE" ? (
                          <button
                            type="button"
                            className="gt-button"
                            disabled={busyId === item.id}
                            onClick={() => void claimRefund(item)}
                          >
                            {busyId === item.id ? "Submitting…" : "Request refund"}
                          </button>
                        ) : (
                          <ol className="gt-refund-progress" aria-label="Refund request status">
                            <li className="complete">Refund Eligible</li>
                            <li className="complete">Refund Requested</li>
                            <li className="complete">Refund Processed (Simulated)</li>
                          </ol>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="gt-empty-inline">No past reservations.</p>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
