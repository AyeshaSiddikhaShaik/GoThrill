"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function HostForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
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
      router.push(`/experiences/${result.event.id}`);
    } catch {
      setError("Connection interrupted. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="glass-panel space-y-5 rounded-2xl p-6 sm:p-8">
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="space-y-2 text-xs text-slate-300 sm:col-span-2">
          Experience name
          <input className="input-dark" name="title" required maxLength={120} placeholder="A name for the world" />
        </label>
        <label className="space-y-2 text-xs text-slate-300 sm:col-span-2">
          Short subtitle
          <input className="input-dark" name="subtitle" required maxLength={240} placeholder="A quiet invitation" />
        </label>
        <label className="space-y-2 text-xs text-slate-300">
          Category
          <select className="input-dark" name="category" required defaultValue="Light installation">
            <option>Light installation</option>
            <option>Spatial installation</option>
            <option>Acoustic installation</option>
            <option>Sensory environment</option>
            <option>Immersive performance</option>
          </select>
        </label>
        <label className="space-y-2 text-xs text-slate-300">
          Fixed seat capacity
          <input className="input-dark font-mono" name="total_capacity" type="number" min={1} max={10000} step={1} required placeholder="24" />
        </label>
        <label className="space-y-2 text-xs text-slate-300">
          Venue
          <input className="input-dark" name="venue" required maxLength={160} placeholder="The Serein Hall" />
        </label>
        <label className="space-y-2 text-xs text-slate-300">
          City
          <input className="input-dark" name="city" required maxLength={120} placeholder="Reykjavik" />
        </label>
        <label className="space-y-2 text-xs text-slate-300 sm:col-span-2">
          Date and entry time
          <input className="input-dark" name="starts_at" type="datetime-local" required />
        </label>
        <label className="space-y-2 text-xs text-slate-300 sm:col-span-2">
          Description
          <textarea className="input-dark min-h-32 resize-y leading-6" name="description" required minLength={20} maxLength={2000} placeholder="Describe the atmosphere and what guests will encounter." />
        </label>
      </div>
      {error && <p role="alert" className="rounded-lg border border-rose-300/20 bg-rose-300/[0.06] px-4 py-3 text-sm text-rose-200">{error}</p>}
      <div className="flex flex-col justify-between gap-4 border-t border-white/[0.08] pt-5 sm:flex-row sm:items-center">
        <p className="max-w-sm text-[10px] leading-5 text-slate-500">
          Experiences created here are part of this fictional demonstration platform.
        </p>
        <button className="primary-button" type="submit" disabled={busy}>
          {busy ? "Creating…" : "Create experience"} <span aria-hidden="true">→</span>
        </button>
      </div>
    </form>
  );
}
