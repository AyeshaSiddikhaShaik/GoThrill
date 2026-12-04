"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  adventureActivities,
  findAdventure,
  formatRupees,
  matchesAdventureLocation
} from "@/components/AdventureArtwork";
import {
  formatDate,
  formatTime,
  priceForExperience,
  type Experience
} from "@/lib/experience";

type Reservation = {
  id: string;
  event_id: string;
  seats: number;
  status: "HELD" | "CONFIRMED" | "CANCELLED" | "EXPIRED";
  expires_at: string;
  starts_at: string;
  price_inr: number | null;
  event_cancelled_at: string | null;
  refund_status: "NONE" | "ELIGIBLE" | "REQUESTED";
  refund_requested_at: string | null;
  title: string;
  category: string;
  city: string;
};

type AssistantUser = { name: string; email: string };
type AssistantLink = { href: string; label: string };
type Message = {
  id: number;
  role: "assistant" | "user";
  text: string;
  links?: AssistantLink[];
};

const quickPrompts = [
  "What's available?",
  "Rishikesh adventures",
  "Prices and seat totals",
  "How do holds work?",
  "My bookings",
  "Refund policy & timeline"
];

const retiredDemoTitles = new Set([
  "submerged light cathedral",
  "mirror horizon chamber",
  "bioluminescent tide vault",
  "zero-gravity sound pavilion",
  "prismatic fog sanctuary",
  "obsidian sky observatory"
]);

function normalize(value: string): string {
  return value.toLocaleLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function isVisibleEvent(event: Experience): boolean {
  const title = event.title.trim().toLocaleLowerCase();
  const category = event.category.toLocaleLowerCase();
  return !retiredDemoTitles.has(title) &&
    category !== "demo" &&
    !category.includes("test") &&
    !title.includes("smoke test");
}

function getUpcoming(events: Experience[]): Experience[] {
  const now = Date.now();
  return events
    .filter((event) => Date.parse(event.starts_at) >= now)
    .sort((left, right) => left.starts_at.localeCompare(right.starts_at));
}

function eventLine(event: Experience): string {
  const availability = event.available_seats > 0
    ? `${event.available_seats} seats available`
    : "fully booked";
  const price = priceForExperience(event);
  const rate = price === undefined ? "" : ` · ${formatRupees(price)} per person`;
  return `${event.title} — ${event.city}, ${formatDate(event.starts_at)} at ${formatTime(event.starts_at)} · ${availability}${rate}.`;
}

function isRefundQuestion(question: string): boolean {
  return /\b(refund(?:s|ed)?|money back|money returned|how many days|refund details|session deleted by organizer|session cancelled by organizer|cancelled by organizer|canceled by organizer|organizer (?:deleted|cancelled|canceled|removed))\b/i.test(question);
}

function reservationPrice(reservation: Reservation): number | undefined {
  if (reservation.price_inr !== null && reservation.price_inr !== undefined) {
    return reservation.price_inr;
  }
  return priceForExperience(reservation);
}

function answerQuestion(
  question: string,
  events: Experience[],
  reservations: Reservation[],
  authenticated: boolean | null,
  user: AssistantUser | null
): Omit<Message, "id" | "role"> {
  const query = normalize(question);
  const links: AssistantLink[] = [];

  if (isRefundQuestion(question)) {
    if (authenticated === null) {
      return {
        text: "I can explain the refund policy, but your sign-in status is still loading. Eligible refunds have a stated processing target of 3–5 business days. This demo records requests and does not transfer money.",
        links: [{ href: "/login", label: "Sign in" }, { href: "/reservations", label: "Open My Bookings" }]
      };
    }
    if (!authenticated) {
      return {
        text: "Eligible refunds, including confirmed sessions cancelled by an organizer, are expected to be processed within 3–5 business days under the stated policy. Sign in to check or request a refund in My Bookings. This demo records requests; it does not transfer money.",
        links: [{ href: "/login", label: "Sign in" }, { href: "/reservations", label: "Open My Bookings" }]
      };
    }

    const accountBookings = reservations.filter((item) =>
      item.status === "CONFIRMED" ||
      item.event_cancelled_at !== null ||
      item.refund_status !== "NONE"
    );
    const titleMatches = accountBookings.filter((item) => {
      const titleTerms = normalize(item.title).split(" ").filter((term) => term.length > 3);
      return titleTerms.some((term) => query.includes(term));
    });
    const eligibleHistory = accountBookings.filter((item) =>
      item.event_cancelled_at !== null || item.refund_status !== "NONE"
    );
    const relatedBookings = (
      titleMatches.length
        ? titleMatches
        : eligibleHistory.length
          ? eligibleHistory
          : accountBookings
    ).slice(0, 5);
    const bookingLines = relatedBookings.map((item) => {
      const price = reservationPrice(item);
      const amount = price === undefined
        ? "amount not listed"
        : `${formatRupees(price * item.seats)} (${item.seats} seat${item.seats === 1 ? "" : "s"} at ${formatRupees(price)} / person)`;
      const state = item.refund_status === "REQUESTED"
        ? "refund request recorded"
        : item.refund_status === "ELIGIBLE"
          ? "refund eligible — request available in My Bookings"
          : item.event_cancelled_at
            ? "session cancelled by organizer"
            : item.status.toLowerCase();
      return `${item.title} · ${formatDate(item.starts_at)} · reservation ${item.id} · ${amount} · ${state}`;
    });

    return {
      text: [
        "Refund policy: eligible refunds are expected to be processed within 3–5 business days under the stated policy. This GoThrill demo records a request but does not initiate or verify a payment transfer.",
        `Full Name: ${user?.name || "not available"} · Registered Email: ${user?.email || "not available"}`,
        bookingLines.length
          ? `Relevant booking${bookingLines.length === 1 ? "" : "s"}:\n${bookingLines.join("\n")}`
          : "No confirmed or refund-related bookings were returned for your account.",
        "For assistance, have your Full Name, Registered Email, Booking / Reservation ID, Experience Title & Session Date, and Amount (₹) ready. You can optionally format these details in this chat below."
      ].join("\n\n"),
      links: [{ href: "/reservations", label: "Open My Bookings" }]
    };
  }

  if (/\b(my booking|my bookings|my reservation|my reservations|my ticket|my tickets|my hold|my holds)\b/.test(query)) {
    if (authenticated === null) {
      return { text: "I’m still checking your sign-in status. Please try that question again in a moment." };
    }
    if (!authenticated) {
      return {
        text: "Sign in to see your personal holds and confirmed tickets. Your booking history is private to your account.",
        links: [{ href: "/login", label: "Sign in" }]
      };
    }

    const active = reservations.filter((item) =>
      item.status === "HELD" && Date.parse(item.expires_at) > Date.now()
    );
    const confirmed = reservations.filter((item) => item.status === "CONFIRMED");
    const bookings = [...active, ...confirmed].filter((item) => {
      const activity = findAdventure(item.title, item.category);
      return activity ? matchesAdventureLocation(activity, item.city) : false;
    });
    if (!bookings.length) {
      return {
        text: "There are no active holds or confirmed tickets in your booking history.",
        links: [{ href: "/experiences", label: "Browse adventures" }, { href: "/reservations", label: "Open My Bookings" }]
      };
    }
    const details = bookings.slice(0, 5).map((item) =>
      `${item.title} · ${item.status === "HELD" ? `hold expires ${formatTime(item.expires_at)}` : "confirmed"} · ${item.seats} seat${item.seats === 1 ? "" : "s"}`
    );
    return {
      text: `Your current bookings:\n${details.join("\n")}`,
      links: [{ href: "/reservations", label: "Open My Bookings" }]
    };
  }

  if (/\b(hold|ttl|confirm|confirmation|cancel|cancellation|expire|expires|booking rule|how do i book)\b/.test(query)) {
    return {
      text: "Choose 1 to all currently available seats and place a hold. By default, holds last 2 minutes; the server controls the expiry. Confirm before the countdown ends. Confirmation is idempotent, so safely retrying the same request won’t create a duplicate booking. Cancel a confirmed booking from My Bookings; expired holds are released back to availability.",
      links: [{ href: "/experiences", label: "Browse sessions" }, { href: "/reservations", label: "Open My Bookings" }]
    };
  }

  const activity = findAdventure(question);

  if (activity) {
    const matchingEvents = getUpcoming(events).filter((event) =>
      findAdventure(event.title, event.category)?.id === activity.id &&
      matchesAdventureLocation(activity, event.city, event.venue)
    );
    const guidePrice = priceForExperience({
      title: activity.title,
      category: activity.title
    });
    const seatCount = question.match(/\b(\d+)\s*(?:seats?|people|persons?|guests?)\b/i);
    const seats = seatCount ? Number(seatCount[1]) : 0;
    const estimate = seats > 1 && !matchingEvents.length && guidePrice !== undefined
      ? ` For ${seats} seats, the guide total estimate is ${formatRupees(guidePrice * seats)}.`
      : "";
    const sessionLines = matchingEvents.slice(0, 3).map((event) => {
      const price = priceForExperience(event);
      const total = seats > 1 && price !== undefined
        ? ` Total estimate for ${seats} seats: ${formatRupees(price * seats)}.`
        : "";
      return `${eventLine(event)}${total}`;
    });
    for (const event of matchingEvents.slice(0, 3)) {
      links.push({ href: `/experiences/${event.id}`, label: `${event.title} session` });
    }
    if (!matchingEvents.length) {
      links.push({ href: "/experiences", label: "See public listings" });
    }
    return {
      text: `${activity.title} is in ${activity.location}; indicative duration ${activity.duration}.${matchingEvents.length ? "" : guidePrice !== undefined ? ` Listed rate: ${formatRupees(guidePrice)} per person.` : " No per-person rate is listed."}${estimate}${sessionLines.length ? `\nUpcoming sessions:\n${sessionLines.join("\n")}` : "\nNo upcoming session for this activity is currently listed."}`,
      links
    };
  }

  const upcoming = getUpcoming(events);
  const locationWords = query.split(" ").filter((word) => word.length > 3);
  const locationMatches = upcoming.filter((event) => {
    const location = normalize(`${event.city} ${event.venue} ${event.title}`);
    return locationWords.some((word) => location.includes(word));
  });
  if (locationMatches.length) {
    const sessions = locationMatches.slice(0, 5);
    return {
      text: `Upcoming sessions matching that place:\n${sessions.map(eventLine).join("\n")}`,
      links: sessions.map((event) => ({ href: `/experiences/${event.id}`, label: event.title }))
    };
  }

  const locationActivities = adventureActivities.filter((item) =>
    normalize(item.location).split(" ").some(
      (part) => part.length > 3 && locationWords.includes(part)
    )
  );
  if (locationActivities.length) {
    return {
      text: `Adventure guides for that area:\n${locationActivities.map((item) =>
        `${item.title} · ${item.location} · ${item.duration} · ${formatRupees(item.pricePerPerson)} per person`
      ).join("\n")}\nCheck the live listing for currently scheduled sessions.`,
      links: [{ href: "/experiences", label: "Browse live listings" }]
    };
  }

  if (/\b(price|prices|cost|costs|fee|fees|rate|rates|estimate)\b/.test(query)) {
    const upcoming = getUpcoming(events);
    const matchedActivities = new Set(
      upcoming.flatMap((event) => {
        const activity = findAdventure(event.title, event.category);
        return activity && matchesAdventureLocation(activity, event.city, event.venue)
          ? [activity.id]
          : [];
      })
    );
    const sessionRates = upcoming.map((event) => {
      const price = priceForExperience(event);
      return `${event.title} · ${event.city} · ${price === undefined ? "rate not listed" : `${formatRupees(price)} / person`}`;
    });
    const guideRates = adventureActivities
      .filter((activity) => !matchedActivities.has(activity.id))
      .map((item) => `${item.title} · guide rate ${formatRupees(item.pricePerPerson)} / person`);
    return {
      text: [...sessionRates, ...guideRates].join("\n") +
        "\nListed rates are estimates; check the session page and confirm current terms with the operator.",
      links: [{ href: "/experiences", label: "Browse all adventures" }]
    };
  }

  if (/\b(available|availability|upcoming|sessions|dates|schedule|events)\b/.test(query)) {
    const sessions = upcoming.slice(0, 5);
    return {
      text: sessions.length
        ? `Upcoming sessions from the live event list:\n${sessions.map(eventLine).join("\n")}`
        : "There are no upcoming sessions in the live event list right now. The ten adventure guides are still available to browse.",
      links: sessions.map((event) => ({ href: `/experiences/${event.id}`, label: event.title })).concat(
        [{ href: "/experiences", label: "Browse all adventures" }]
      )
    };
  }

  return {
    text: "I can help with live sessions, locations, listed per-person rates, seat estimates, booking rules, and your own reservations. Try asking about a specific activity or place.",
    links: [{ href: "/experiences", label: "Browse adventures" }]
  };
}

export function GoThrillAssistant() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [events, setEvents] = useState<Experience[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [user, setUser] = useState<AssistantUser | null>(null);
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const [dataNote, setDataNote] = useState("");
  const [showRefundDetails, setShowRefundDetails] = useState(false);
  const [refundNote, setRefundNote] = useState("");
  const [messages, setMessages] = useState<Message[]>([{
    id: 0,
    role: "assistant",
    text: "Hi, I’m your free GoThrill guide. Ask me about live adventures, listed rates, or booking rules."
  }]);
  const nextId = useRef(1);
  const endOfMessages = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (pathname === "/login") setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    async function loadLiveData() {
      setLoading(true);
      setDataNote("");
      try {
        const [eventsResponse, sessionResponse] = await Promise.all([
          fetch("/api/events"),
          fetch("/api/auth/me")
        ]);
        const [eventsResult, sessionResult] = await Promise.all([
          eventsResponse.json().catch(() => ({})),
          sessionResponse.json().catch(() => ({}))
        ]);
        if (!active) return;

        if (eventsResponse.ok && Array.isArray(eventsResult.events)) {
          setEvents((eventsResult.events as Experience[]).filter(isVisibleEvent));
        } else {
          setDataNote(eventsResult.error || "Live event data is unavailable right now.");
        }

        if (sessionResponse.status === 401) {
          setAuthenticated(false);
          setUser(null);
          setReservations([]);
          return;
        }
        if (!sessionResponse.ok) {
          setAuthenticated(null);
          setDataNote((current) => current || sessionResult.error || "Sign-in status could not be checked.");
          return;
        }
        const sessionUser = sessionResult.user as Partial<AssistantUser> | undefined;
        if (
          !sessionUser ||
          typeof sessionUser.name !== "string" ||
          typeof sessionUser.email !== "string"
        ) {
          setAuthenticated(null);
          setDataNote("The signed-in account details could not be read.");
          return;
        }
        setAuthenticated(true);
        setUser({ name: sessionUser.name, email: sessionUser.email });

        const reservationResponse = await fetch("/api/me/reservations");
        const reservationResult = await reservationResponse.json().catch(() => ({}));
        if (!active) return;
        if (reservationResponse.status === 401) {
          setAuthenticated(false);
          setUser(null);
          setReservations([]);
        } else if (reservationResponse.ok && Array.isArray(reservationResult.reservations)) {
          setReservations(reservationResult.reservations as Reservation[]);
        } else {
          setDataNote((current) => current || reservationResult.error || "Your reservation data is unavailable.");
        }
      } catch {
        if (active) setDataNote("Live app data could not be refreshed. Booking rules and activity guides are still available.");
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadLiveData();
    return () => {
      active = false;
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth";
      endOfMessages.current?.scrollIntoView({ behavior, block: "end" });
    }
  }, [messages, open]);

  function sendMessage(text: string) {
    const question = text.trim();
    if (!question || loading) return;
    const answer = answerQuestion(question, events, reservations, authenticated, user);
    if (isRefundQuestion(question)) {
      setShowRefundDetails(authenticated === true);
    }
    setMessages((current) => [
      ...current,
      { id: nextId.current++, role: "user", text: question },
      { id: nextId.current++, role: "assistant", ...answer }
    ]);
    setDraft("");
  }

  function submitRefundDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const booking = reservations.find((item) =>
      item.event_cancelled_at !== null || item.refund_status !== "NONE"
    ) ?? reservations.find((item) => item.status === "CONFIRMED");
    const price = booking ? reservationPrice(booking) : undefined;
    const lines = [
      "Refund assistance summary (review before sharing):",
      `Full Name: ${user?.name || "not available"}`,
      `Registered Email: ${user?.email || "not available"}`,
      `Booking / Reservation ID: ${booking?.id || "not available"}`,
      `Experience Title & Session Date: ${booking ? `${booking.title} · ${formatDate(booking.starts_at)}` : "not available"}`,
      `Amount (₹): ${booking && price !== undefined ? formatRupees(price * booking.seats) : "not listed"}`,
      `Optional note: ${refundNote.trim() || "none provided"}`,
      "This summary stays in this chat; it is not submitted to a support or payment service."
    ];
    setMessages((current) => [
      ...current,
      {
        id: nextId.current++,
        role: "assistant",
        text: lines.join("\n"),
        links: [{ href: "/reservations", label: "Open My Bookings" }]
      }
    ]);
    setRefundNote("");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    sendMessage(draft);
  }

  if (pathname === "/login") return null;

  return (
    <aside className="gt-assistant" aria-label="GoThrill booking assistant">
      {open && (
        <section id="gt-assistant-panel" className="gt-assistant-panel" aria-labelledby="gt-assistant-title">
          <header className="gt-assistant-header">
            <div>
              <p>Free local guide</p>
              <h2 id="gt-assistant-title">Ask GoThrill</h2>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close Ask GoThrill">
              ×
            </button>
          </header>
          <p className="gt-assistant-data-note" aria-live="polite">
            {loading ? "Refreshing live adventure and booking data…" : dataNote || "Answers use live app data and platform booking rules."}
          </p>
          <div className="gt-assistant-quick-prompts">
            {quickPrompts.map((prompt) => (
              <button
                type="button"
                key={prompt}
                onClick={() => sendMessage(prompt)}
                disabled={loading}
              >
                {prompt}
              </button>
            ))}
          </div>
          <div className="gt-assistant-messages" role="log" aria-live="polite">
            {messages.map((message) => (
              <article className={`gt-assistant-message ${message.role}`} key={message.id}>
                <p>{message.text}</p>
                {message.links?.length ? (
                  <div className="gt-assistant-message-links">
                    {message.links.map((link) => (
                      <Link href={link.href} key={`${message.id}-${link.href}`}>
                        {link.label} <span aria-hidden="true">↗</span>
                      </Link>
                    ))}
                  </div>
                ) : null}
              </article>
            ))}
            <div ref={endOfMessages} />
          </div>
          {showRefundDetails && authenticated && (
            <form className="gt-assistant-refund-form" onSubmit={submitRefundDetails}>
              <label htmlFor="gt-assistant-refund-note">
                Optional note or details for a formatted refund summary
              </label>
              <textarea
                id="gt-assistant-refund-note"
                value={refundNote}
                onChange={(event) => setRefundNote(event.target.value)}
                maxLength={500}
                placeholder="Add any context you want included…"
              />
              <p>Your account and booking details are formatted locally in this chat, not sent to support.</p>
              <button type="submit" disabled={loading}>Format details summary</button>
            </form>
          )}
          <form className="gt-assistant-form" onSubmit={submit}>
            <label className="sr-only" htmlFor="gt-assistant-input">Ask about adventures or bookings</label>
            <input
              id="gt-assistant-input"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Ask about an adventure…"
              maxLength={240}
              disabled={loading}
            />
            <button type="submit" disabled={loading || !draft.trim()} aria-label="Send message">
              Send
            </button>
          </form>
        </section>
      )}
      <button
        className="gt-assistant-launcher"
        type="button"
        aria-expanded={open}
        aria-controls={open ? "gt-assistant-panel" : undefined}
        onClick={() => setOpen((current) => !current)}
      >
        <span aria-hidden="true">✦</span> {open ? "Close guide" : "Ask GoThrill"}
      </button>
    </aside>
  );
}
