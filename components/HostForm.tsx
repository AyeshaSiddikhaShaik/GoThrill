"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { adventureActivities, formatRupees } from "@/components/AdventureArtwork";
import {
  isRetiredDemoExperience,
  priceForExperience,
  type Experience
} from "@/lib/experience";
import { formatDate, formatTime } from "@/lib/experience";

type HostedEvent = Experience & { organizer_id: string };

export function HostForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [activityId, setActivityId] = useState("");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [city, setCity] = useState("");
  const [priceInr, setPriceInr] = useState("");
  const [hostedSessions, setHostedSessions] = useState<HostedEvent[]>([]);
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState("");
  const [dashboardNotice, setDashboardNotice] = useState("");
  const [deletingSessionId, setDeletingSessionId] = useState("");
  const [createdEvent, setCreatedEvent] = useState<{ id: string; title: string } | null>(null);

  const refreshHostedSessions = useCallback(async () => {
    try {
      const [userResponse, eventsResponse] = await Promise.all([
        fetch("/api/auth/me"),
        fetch("/api/events")
      ]);
      if (userResponse.status === 401) {
        router.replace("/login");
        return;
      }

      const userResult = await userResponse.json();
      const eventsResult = await eventsResponse.json();
      if (!userResponse.ok) {
        throw new Error(userResult.error || "Your host account could not be loaded.");
      }
      if (!eventsResponse.ok) {
        throw new Error(eventsResult.error || "Hosted sessions could not be loaded.");
      }

      const userId = userResult.user?.id;
      if (typeof userId !== "string" || !Array.isArray(eventsResult.events)) {
        throw new Error("The host dashboard received an invalid response.");
      }
      const sessions = (eventsResult.events as HostedEvent[])
        .filter((event) =>
          event.organizer_id === userId && !isRetiredDemoExperience(event.title)
        )
        .sort((left, right) => left.starts_at.localeCompare(right.starts_at));
      setHostedSessions(sessions);
      setDashboardError("");
    } catch (cause) {
      setDashboardError(
        cause instanceof Error ? cause.message : "Hosted sessions could not be loaded."
      );
    } finally {
      setDashboardLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void refreshHostedSessions();
    const timer = window.setInterval(() => void refreshHostedSessions(), 30000);
    window.addEventListener("focus", refreshHostedSessions);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshHostedSessions);
    };
  }, [refreshHostedSessions]);

  function chooseActivity(id: string) {
    setActivityId(id);
    const activity = adventureActivities.find((item) => item.id === id);
    setPriceInr(activity ? String(activity.pricePerPerson) : "");
    if (!activity) return;
    setTitle(activity.title);
    setCategory(activity.title);
    setCity(activity.location);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setCreatedEvent(null);
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const localDate = String(form.get("starts_at") || "");
    const startsAt = new Date(localDate);
    if (!localDate || Number.isNaN(startsAt.getTime()) || startsAt <= new Date()) {
      setError("Choose a valid date and time in the future.");
      setBusy(false);
      return;
    }

    try {
      const response = await fetch("/api/events", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: form.get("title"),
          subtitle: form.get("subtitle"),
          description: form.get("description"),
          category: form.get("category"),
          venue: form.get("venue"),
          city: form.get("city"),
          total_capacity: Number(form.get("total_capacity")),
          ...(priceInr === "" ? {} : { price_inr: Number(priceInr) }),
          starts_at: startsAt.toISOString()
        })
      });
      const result = await response.json().catch(() => ({}));
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      if (!response.ok) {
        setError(result.error || "Your experience could not be created.");
        return;
      }
      const event = result.event as HostedEvent | undefined;
      if (!event?.id) {
        setError("The session was created, but the server did not return its public link.");
        return;
      }
      setCreatedEvent({ id: event.id, title: event.title });
      void refreshHostedSessions();
    } catch {
      setError("Connection interrupted. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteSession(session: HostedEvent) {
    const confirmed = window.confirm(
      `Cancel "${session.title}"? Active holds will be released. Confirmed bookings will remain in history and become refund-eligible. No payment is processed by this demo.`
    );
    if (!confirmed) return;

    setDashboardError("");
    setDashboardNotice("");
    setDeletingSessionId(session.id);
    try {
      const response = await fetch(`/api/events/${session.id}`, { method: "DELETE" });
      const result = await response.json().catch(() => ({}));
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      if (!response.ok) {
        throw new Error(result.error || "This session could not be cancelled.");
      }
      setDashboardNotice(
        result.already_cancelled
          ? `${session.title} was already cancelled.`
          : `${session.title} was cancelled. ${result.released_seats} held seat(s) were released; ${result.refund_eligible_bookings} confirmed booking(s) are refund-eligible. Refund requests are tracked here, but payments are not processed by this demo.`
      );
      await refreshHostedSessions();
    } catch (cause) {
      setDashboardError(
        cause instanceof Error ? cause.message : "This session could not be cancelled."
      );
    } finally {
      setDeletingSessionId("");
    }
  }

  return (
    <div className="gt-host-workspace">
      {createdEvent && (
        <p className="gt-host-created" role="status">
          <strong>{createdEvent.title}</strong> is published.{" "}
          <Link href={`/experiences/${createdEvent.id}`}>Open the public session page →</Link>
        </p>
      )}

      <section className="gt-host-dashboard" aria-labelledby="hosted-sessions-title">
        <header className="gt-host-dashboard-heading">
          <div>
            <p className="gt-eyebrow">Host Dashboard</p>
            <h2 id="hosted-sessions-title">Your hosted sessions</h2>
          </div>
          <span>{hostedSessions.length.toString().padStart(2, "0")}</span>
        </header>
        {dashboardError && <p role="alert" className="gt-notice gt-notice-error">{dashboardError}</p>}
        {dashboardNotice && <p role="status" className="gt-notice gt-notice-success">{dashboardNotice}</p>}
        {dashboardLoading ? (
          <p className="gt-host-dashboard-empty">Loading your hosted sessions…</p>
        ) : hostedSessions.length ? (
          <ul className="gt-hosted-session-list">
            {hostedSessions.map((session) => {
              const price = priceForExperience(session);
              return (
                <li key={session.id}>
                  <div>
                    <strong>{session.title}</strong>
                    <span>{session.city} · {formatDate(session.starts_at)} · {formatTime(session.starts_at)}</span>
                    <small>{session.available_seats} of {session.total_capacity} seats available</small>
                    {price !== undefined && <small>{formatRupees(price)} / person</small>}
                  </div>
                  <div className="gt-hosted-session-actions">
                    <Link href={`/experiences/${session.id}`} aria-label={`View ${session.title}`}>
                      View session <span aria-hidden="true">↗</span>
                    </Link>
                    <button
                      className="gt-delete-session-button"
                      type="button"
                      disabled={deletingSessionId === session.id}
                      onClick={() => void deleteSession(session)}
                    >
                      {deletingSessionId === session.id ? "Cancelling…" : "Delete session"}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="gt-host-dashboard-empty">Your published sessions and live seat availability will appear here.</p>
        )}
      </section>

      <form onSubmit={submit} className="gt-host-form">
        <label className="gt-form-field gt-form-field-wide">
          Start with an activity
          <select
            className="gt-input"
            value={activityId}
            onChange={(event) => chooseActivity(event.target.value)}
          >
            <option value="">Choose an activity (optional)</option>
            {adventureActivities.map((activity) => (
              <option value={activity.id} key={activity.id}>
                {activity.title} · {activity.location}
              </option>
            ))}
          </select>
          <small>Choosing one fills the title and location. You can edit both.</small>
        </label>
        <div className="gt-form-grid">
          <label className="gt-form-field gt-form-field-wide">
            Event title
            <input
              className="gt-input"
              name="title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              required
              maxLength={120}
              placeholder="Name this adventure session"
            />
          </label>
          <label className="gt-form-field gt-form-field-wide">
            Short description
            <input className="gt-input" name="subtitle" required maxLength={240} placeholder="A clear one-line summary" />
          </label>
          <label className="gt-form-field">
            Activity category
            <input
              className="gt-input"
              name="category"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              required
              maxLength={120}
              placeholder="e.g. River Rafting"
            />
          </label>
          <label className="gt-form-field">
            Fixed seat capacity
            <input className="gt-input gt-mono" name="total_capacity" type="number" min={1} max={10000} step={1} required placeholder="24" />
          </label>
          <label className="gt-form-field">
            Price per person (₹)
            <input
              className="gt-input gt-mono"
              name="price_inr"
              type="number"
              min={0}
              step={1}
              inputMode="numeric"
              value={priceInr}
              onChange={(event) => setPriceInr(event.target.value)}
              placeholder="Leave blank if unknown"
            />
          </label>
          <label className="gt-form-field">
            Venue / meeting point
            <input className="gt-input" name="venue" required maxLength={160} placeholder="Add the actual operator meeting point" />
          </label>
          <label className="gt-form-field">
            City / region
            <input
              className="gt-input"
              name="city"
              value={city}
              onChange={(event) => setCity(event.target.value)}
              required
              maxLength={120}
              placeholder="e.g. Rishikesh, Uttarakhand"
            />
          </label>
          <label className="gt-form-field gt-form-field-wide">
            Session date and start time
            <input className="gt-input" name="starts_at" type="datetime-local" required />
          </label>
          <label className="gt-form-field gt-form-field-wide">
            Session details
            <textarea className="gt-input gt-textarea" name="description" required minLength={20} maxLength={2000} placeholder="Add verified session details. Do not include unconfirmed safety, price, or operator claims." />
          </label>
        </div>
        {error && <p role="alert" className="gt-notice gt-notice-error">{error}</p>}
        <div className="gt-form-footer">
          <p>Enter a non-negative whole-rupee rate, or leave it blank if it is not confirmed.</p>
          <button className="gt-button" type="submit" disabled={busy}>
            {busy ? "Creating session…" : "Publish session"} <span aria-hidden="true">→</span>
          </button>
        </div>
      </form>
    </div>
  );
}
