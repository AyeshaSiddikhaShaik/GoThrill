import Link from "next/link";
import type { Experience } from "@/lib/experience";
import { artworkFor, formatDate, formatTime } from "@/lib/experience";

export function EventCard({ event }: { event: Experience }) {
  return (
    <Link
      href={`/experiences/${event.id}`}
      className="experience-card group overflow-hidden rounded-xl border border-white/[0.09] bg-[#0b0f18] transition duration-300 hover:-translate-y-1 hover:border-cyan-100/30"
    >
      <div
        className="experience-art relative aspect-[1.42] overflow-hidden bg-[#101523]"
        style={{ backgroundImage: `url("${artworkFor(event.title)}")` }}
        role="img"
        aria-label={`Architectural light artwork for ${event.title}`}
      >
        <div className="absolute inset-0 bg-gradient-to-t from-[#090b12] via-transparent to-black/5" />
        <span className="absolute left-5 top-5 rounded-full border border-white/15 bg-black/35 px-3 py-1 text-[10px] uppercase tracking-[0.2em] text-slate-200 backdrop-blur-md">
          {event.category}
        </span>
        <span className="absolute bottom-5 left-5 font-mono text-[10px] tracking-[0.18em] text-cyan-100/70">
          {event.id.slice(0, 8).toUpperCase()}
        </span>
        <span className="absolute bottom-5 right-5 font-mono text-xs text-cyan-50">
          {event.available_seats.toString().padStart(2, "0")} /{" "}
          {event.total_capacity.toString().padStart(2, "0")} SEATS
        </span>
      </div>
      <div className="p-5 sm:p-6">
        <p className="text-[10px] uppercase tracking-[0.22em] text-cyan-200/65">
          {event.city} <span className="px-1 text-slate-600">/</span> {event.venue}
        </p>
        <h2 className="mt-3 font-display text-2xl leading-tight text-[#f4f2ee] transition group-hover:text-cyan-100 sm:text-[1.7rem]">
          {event.title}
        </h2>
        <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-400">
          {event.subtitle}
        </p>
        <div className="mt-5 flex items-center justify-between border-t border-white/[0.08] pt-4 text-xs text-slate-400">
          <span>{formatDate(event.starts_at)}</span>
          <span className="font-mono text-slate-300">{formatTime(event.starts_at)}</span>
        </div>
      </div>
    </Link>
  );
}
