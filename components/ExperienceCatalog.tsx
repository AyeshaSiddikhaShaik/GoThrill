"use client";

import { useEffect, useMemo, useState } from "react";
import { EventCard } from "@/components/EventCard";
import type { Experience } from "@/lib/experience";

export function ExperienceCatalog() {
  const [events, setEvents] = useState<Experience[]>([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All experiences");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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
        if (!response.ok) throw new Error(result.error || "Experiences could not be loaded.");
        if (active) {
          setEvents(result.events as Experience[]);
          setError("");
        }
      } catch (cause) {
        if (active) {
          setError(cause instanceof Error ? cause.message : "Experiences could not be loaded.");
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

  const categories = useMemo(
    () => ["All experiences", ...Array.from(new Set(events.map((event) => event.category)))],
    [events]
  );
  const visible = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return events.filter((event) => {
      const matchesCategory = category === "All experiences" || event.category === category;
      const matchesQuery =
        !normalized ||
        [event.title, event.subtitle, event.city, event.venue, event.category]
          .some((value) => value.toLowerCase().includes(normalized));
      return matchesCategory && matchesQuery;
    });
  }, [category, events, query]);

  return (
    <main className="page-shell pb-24 pt-12 sm:pt-16">
      <section className="relative overflow-hidden border-b border-white/[0.09] pb-10 sm:pb-14">
        <div className="pointer-events-none absolute -right-4 top-0 h-56 w-56 rounded-full bg-cyan-300/[0.06] blur-3xl" />
        <p className="eyebrow">A collection of elsewhere</p>
        <div className="mt-4 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-3xl">
            <h1 className="font-display text-5xl leading-[0.98] text-[#f4f2ee] sm:text-7xl">
              Find your way <span className="text-cyan-100/80">inside.</span>
            </h1>
            <p className="mt-5 max-w-xl text-sm leading-7 text-slate-400 sm:text-base">
              Six fictional worlds of light, sound, and space. Choose a moment, then step through.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-500">
            <span className="h-px w-8 bg-cyan-100/40" />
            <span>FICTIONAL DEMO EXPERIENCES</span>
          </div>
        </div>
        <div className="mt-8 grid gap-3 sm:grid-cols-[minmax(220px,1fr)_auto] sm:items-center">
          <label className="relative block">
            <span className="sr-only">Search experiences</span>
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-500">⌕</span>
            <input
              className="input-dark pl-10"
              placeholder="Search a place, mood, or city"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <div className="quiet-scrollbar flex gap-2 overflow-x-auto pb-1">
            {categories.map((item) => (
              <button
                key={item}
                onClick={() => setCategory(item)}
                className={`whitespace-nowrap rounded-full border px-4 py-2.5 text-[10px] uppercase tracking-[0.14em] transition ${
                  category === item
                    ? "border-cyan-100/35 bg-cyan-100/[0.09] text-cyan-50"
                    : "border-white/10 text-slate-400 hover:border-white/25 hover:text-slate-200"
                }`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="pt-8">
        <div className="mb-5 flex items-center justify-between">
          <p className="eyebrow">Available encounters</p>
          <p className="font-mono text-[10px] text-slate-500">
            {loading ? "—" : String(visible.length).padStart(2, "0")} / {String(events.length).padStart(2, "0")}
          </p>
        </div>
        {error ? (
          <div className="glass-panel rounded-xl p-6 text-sm text-rose-200">{error}</div>
        ) : loading ? (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="aspect-[1.3] animate-pulse rounded-xl bg-white/[0.035]" />
            ))}
          </div>
        ) : visible.length ? (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {visible.map((event) => <EventCard key={event.id} event={event} />)}
          </div>
        ) : (
          <div className="glass-panel rounded-xl px-6 py-14 text-center">
            <h2 className="font-display text-3xl text-slate-100">Nothing in this corner of the world.</h2>
            <p className="mt-3 text-sm text-slate-400">Try a different search or category.</p>
          </div>
        )}
      </section>
      <footer className="mt-14 border-t border-white/[0.08] pt-5 text-[10px] uppercase tracking-[0.18em] text-slate-600">
        VEIL / GO BEYOND THE ORDINARY / FICTIONAL DEMO
      </footer>
    </main>
  );
}
