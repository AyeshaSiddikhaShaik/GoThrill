"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AdventureArtwork,
  adventureActivities,
  findAdventure,
  formatRupees,
  matchesAdventureLocation,
  type AdventureActivity
} from "@/components/AdventureArtwork";
import { EventCard } from "@/components/EventCard";
import {
  isRetiredDemoExperience,
  priceForExperience,
  type Experience
} from "@/lib/experience";
import { formatDate } from "@/lib/experience";

type RegionFilter = "All adventures" | "Water" | "Air" | "Trail";
const headlines = [
  "EVERY RIDGE. EVERY BOOKING.",
  "EVERY RAPID. EVERY BOOKING.",
  "EVERY PEAK. EVERY BOOKING.",
  "BOOK THE BOLD STUFF.."
];
const heroSlides = adventureActivities.filter((activity) =>
  ["river-rafting", "ziplining", "paragliding", "bungee-jumping", "scuba-diving"].includes(activity.id)
);

function ActivityCard({
  activity,
  sessions,
  loading,
  sessionError
}: {
  activity: AdventureActivity;
  sessions: Experience[];
  loading: boolean;
  sessionError: boolean;
}) {
  const upcomingSessions = sessions
    .filter((session) => Date.parse(session.starts_at) >= Date.now())
    .sort((left, right) => Date.parse(left.starts_at) - Date.parse(right.starts_at));
  const nextSession = upcomingSessions.find((session) => session.available_seats > 0) ??
    upcomingSessions[0];
  const nextPrice = nextSession ? priceForExperience(nextSession) : undefined;
  const availableDates = new Set(
    upcomingSessions
      .filter((session) => session.available_seats > 0)
      .map((session) => new Date(session.starts_at).toISOString().slice(0, 10))
  );

  return (
    <article className="gt-activity-card" id={`activity-${activity.id}`}>
      <AdventureArtwork title={activity.title} className="gt-activity-art" />
      <div className="gt-activity-copy">
        <div className="gt-card-tags">
          <span className="gt-tag">{activity.region} adventure</span>
          <span className="gt-location-tag">{activity.location}</span>
        </div>
        <h3>{activity.title}</h3>
        <p className="gt-activity-description">{activity.description}</p>
        <div className="gt-activity-facts">
          <span><strong>Indicative duration</strong>{activity.duration}</span>
          {!sessions.length && (
            <span>
              <strong>Listed rate</strong>
              {formatRupees(activity.pricePerPerson)} / person
            </span>
          )}
        </div>
        <div className="gt-activity-session-list" aria-live="polite">
          {loading ? (
            <p className="gt-session-note">Checking live sessions…</p>
          ) : sessionError ? (
            <p className="gt-session-note">Live session status is unavailable.</p>
          ) : sessions.length ? (
            nextSession ? (
              <Link
                href={`/experiences/${nextSession.id}`}
                className="gt-live-session"
              >
                <span>
                  <strong>
                    {availableDates.size > 1
                      ? `${availableDates.size} upcoming dates available`
                      : availableDates.size === 1
                        ? "Date available"
                        : "Next session"}
                  </strong>
                  <small>
                    {nextSession.city} · Next: {new Intl.DateTimeFormat("en", {
                      month: "short",
                      day: "numeric",
                      timeZone: "UTC"
                    }).format(new Date(nextSession.starts_at))}
                    {nextSession.available_seats > 0
                      ? ` · ${nextSession.available_seats} seats left`
                      : " · Fully booked"}
                  </small>
                  {nextPrice !== undefined && (
                    <small>{formatRupees(nextPrice)} / person</small>
                  )}
                </span>
                <span className="gt-card-arrow" aria-hidden="true">↗</span>
              </Link>
            ) : (
              <p className="gt-session-note">No upcoming sessions currently available.</p>
            )
          ) : (
            <div className="gt-no-session">
              <span>No session listed</span>
              <Link href="/host">Host an event <span aria-hidden="true">→</span></Link>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

function matchesSearch(values: string[], query: string): boolean {
  const normalized = query.trim().toLocaleLowerCase();
  return !normalized || values.some((value) => value.toLocaleLowerCase().includes(normalized));
}

export function ExperienceCatalog() {
  const [events, setEvents] = useState<Experience[]>([]);
  const [query, setQuery] = useState("");
  const [region, setRegion] = useState<RegionFilter>("All adventures");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [headlineIndex, setHeadlineIndex] = useState(0);
  const [heroSlideIndex, setHeroSlideIndex] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setHeadlineIndex(3);
      return;
    }
    const timer = window.setInterval(
      () => setHeadlineIndex((index) => (index + 1) % headlines.length),
      2800
    );
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(
      () => setHeroSlideIndex((index) => (index + 1) % heroSlides.length),
      3000
    );
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const response = await fetch("/api/events");
        const result = await response.json();
        if (response.status === 401) {
          window.location.assign("/login");
          return;
        }
        if (!response.ok) throw new Error(result.error || "Live sessions could not be loaded.");
        if (active) {
          setEvents(result.events as Experience[]);
          setError("");
        }
      } catch (cause) {
        if (active) {
          setError(cause instanceof Error ? cause.message : "Live sessions could not be loaded.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    const timer = window.setInterval(() => void load(), 30000);
    window.addEventListener("focus", load);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", load);
    };
  }, []);

  const visibleActivities = useMemo(
    () => adventureActivities.filter((activity) =>
      (region === "All adventures" || activity.region === region) &&
      matchesSearch(
        [activity.title, activity.location, activity.region, activity.description],
        query
      )
    ),
    [query, region]
  );

  const activitySessions = useMemo(() => {
    const sessions = new Map<string, Experience[]>();
    for (const activity of adventureActivities) sessions.set(activity.id, []);
    for (const event of events) {
      const activity = findAdventure(event.title, event.category);
      if (activity && matchesAdventureLocation(activity, event.city, event.venue)) {
        sessions.get(activity.id)?.push(event);
      }
    }
    return sessions;
  }, [events]);

  const otherEvents = useMemo(
    () => events.filter((event) => {
      if (region !== "All adventures") return false;
      if (
        event.category.toLowerCase() === "demo" ||
        event.category.toLowerCase().includes("test") ||
        event.title.toLowerCase().includes("smoke test") ||
        isRetiredDemoExperience(event.title)
      ) return false;
      const activity = findAdventure(event.title, event.category);
      if (activity) return false;
      return matchesSearch(
        [event.title, event.subtitle, event.city, event.venue, event.category],
        query
      );
    }),
    [events, query, region]
  );
  const currentHeroSlide = heroSlides[heroSlideIndex];

  return (
    <main className="gt-catalogue">
      <section className="gt-hero gt-hero-showcase">
        <div className="gt-hero-slideshow" aria-label="Featured adventure">
          <AdventureArtwork
            key={currentHeroSlide.id}
            title={currentHeroSlide.title}
            className="gt-hero-slide-art"
          />
          <p className="gt-hero-slide-caption">
            {currentHeroSlide.title} · {currentHeroSlide.location}
          </p>
          <div className="gt-hero-slide-indicators" role="group" aria-label="Choose a featured adventure">
            {heroSlides.map((slide, index) => (
              <button
                type="button"
                key={slide.id}
                className={index === heroSlideIndex ? "active" : ""}
                aria-label={`Show ${slide.title}`}
                aria-pressed={index === heroSlideIndex}
                onClick={() => setHeroSlideIndex(index)}
              />
            ))}
          </div>
        </div>
        <div className="gt-hero-copy">
          <p className="gt-eyebrow"><span /> Ten ways out there · India</p>
          <p className="gt-hero-rotator" key={headlineIndex} aria-label={headlines[headlineIndex]}>
            {headlines[headlineIndex]}
          </p>
          <h1>Go where<br /><em>you feel alive.</em></h1>
          <p className="gt-hero-intro">
            Big air, wild water, open trails. Find your kind of thrill and the
            place it begins.
          </p>
          <a href="#adventures" className="gt-button">
            Explore adventures <span aria-hidden="true">↓</span>
          </a>
        </div>
      </section>

      <nav className="gt-adventure-marquee" aria-label="Jump to an adventure">
        <div className="gt-marquee-track">
          {[0, 1].map((copy) => (
            <div className="gt-marquee-group" key={copy} aria-hidden={copy === 1}>
              {adventureActivities.map((activity) => {
                const session = activitySessions.get(activity.id)?.[0];
                return (
                  <a
                    className="gt-marquee-item"
                    href={session ? `/experiences/${session.id}` : `#activity-${activity.id}`}
                    key={activity.id}
                    tabIndex={copy === 1 ? -1 : undefined}
                  >
                    {activity.title}<span aria-hidden="true"> · </span>
                  </a>
                );
              })}
            </div>
          ))}
        </div>
      </nav>

      <section className="gt-catalogue-controls" aria-label="Adventure filters">
        <label className="gt-search">
          <span aria-hidden="true">⌕</span>
          <span className="sr-only">Search adventures and locations</span>
          <input
            placeholder="Search an adventure or location"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <div className="gt-filter-list" aria-label="Filter by adventure type">
          {(["All adventures", "Water", "Air", "Trail"] as const).map((item) => (
            <button
              key={item}
              onClick={() => setRegion(item)}
              className={region === item ? "active" : ""}
              aria-pressed={region === item}
            >
              {item}
            </button>
          ))}
        </div>
      </section>

      <section className="gt-section" id="adventures">
        <header className="gt-section-heading">
          <div>
            <p className="gt-eyebrow">The GoThrill guide</p>
            <h2>Ten ways to get out there.</h2>
          </div>
          <p className="gt-section-count">{String(visibleActivities.length).padStart(2, "0")} activities</p>
        </header>
        {error && <p role="status" className="gt-notice">{error} Activity guides remain available below.</p>}
        <div className="gt-activity-grid">
          {visibleActivities.map((activity) => (
            <ActivityCard
              key={activity.id}
              activity={activity}
              sessions={activitySessions.get(activity.id) ?? []}
              loading={loading}
              sessionError={Boolean(error)}
            />
          ))}
        </div>
        {!visibleActivities.length && (
          <div className="gt-empty">
            <h3>No adventures match that search.</h3>
            <p>Try a different activity or location.</p>
          </div>
        )}
        <p className="gt-catalogue-disclaimer">
          Listed rates and durations are guidance only, not operator quotes. Confirm current details
          with the operator. Live availability appears only for sessions returned by the event service.
        </p>
      </section>

      {otherEvents.length > 0 && (
        <section className="gt-section gt-other-events">
          <header className="gt-section-heading">
            <div>
              <p className="gt-eyebrow">From the current event service</p>
              <h2>Other published experiences.</h2>
            </div>
            <p className="gt-section-count">{String(otherEvents.length).padStart(2, "0")} listings</p>
          </header>
          <div className="gt-event-grid">
            {otherEvents.map((event) => <EventCard key={event.id} event={event} />)}
          </div>
        </section>
      )}

    </main>
  );
}
