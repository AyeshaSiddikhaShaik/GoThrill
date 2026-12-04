import Link from "next/link";
import { formatDate, formatTime } from "@/lib/experience";
import {
  AdventureArtwork,
  displayAdventureVenue,
  formatRupees
} from "@/components/AdventureArtwork";
import { priceForExperience, type Experience } from "@/lib/experience";

export function EventCard({ event }: { event: Experience }) {
  const price = priceForExperience(event);

  return (
    <Link
      href={`/experiences/${event.id}`}
      className="gt-event-card"
    >
      <AdventureArtwork
        title={event.title}
        category={event.category}
        className="gt-event-card-art"
      />
      <div className="gt-event-card-content">
        <div className="gt-card-tags">
          <span className="gt-tag">{event.category}</span>
          <span className="gt-availability">
            {event.available_seats === 0
              ? "Fully booked"
              : `${event.available_seats} seats available`}
          </span>
        </div>
        <h2>{event.title}</h2>
        <p className="gt-event-subtitle">{event.subtitle}</p>
        <p className="gt-event-location">{displayAdventureVenue(event.venue)} · {event.city}</p>
        {price !== undefined && (
          <p className="gt-event-price">
            {formatRupees(price)} / person
          </p>
        )}
        <div className="gt-event-footer">
          <span>{formatDate(event.starts_at)} · {formatTime(event.starts_at)}</span>
          <span className="gt-card-arrow" aria-hidden="true">↗</span>
        </div>
      </div>
    </Link>
  );
}
