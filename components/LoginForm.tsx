"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

type Mode = "signin" | "signup";

export function LoginForm() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function fillDemo() {
    setMode("signin");
    setEmail("explorer@veil.example");
    setPassword("VeilExplorer2026!");
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/auth/${mode === "signin" ? "login" : "signup"}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(
          mode === "signin" ? { email, password } : { name, email, password }
        )
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error || "We couldn't sign you in. Please try again.");
        return;
      }

      sessionStorage.setItem("veil_threshold_pending", "1");
      router.push("/");
      router.refresh();
    } catch {
      setError("Connection interrupted. Please check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="page-shell grid min-h-[calc(100vh-118px)] items-center gap-12 py-12 lg:grid-cols-[1fr_0.78fr] lg:py-16">
      <section className="relative hidden min-h-[550px] overflow-hidden rounded-2xl border border-white/[0.08] bg-[#090d16] lg:block">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-75"
          style={{ backgroundImage: "url('/art/veil-1.svg')" }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#05070d] via-[#05070d]/15 to-[#05070d]/5" />
        <div className="absolute bottom-10 left-10 max-w-md">
          <p className="eyebrow">Your passage begins here</p>
          <h1 className="mt-4 font-display text-6xl leading-[0.98] text-white">
            Leave the familiar at the threshold.
          </h1>
          <p className="mt-5 text-sm leading-7 text-slate-300/75">
            Reserve a moment in one of VEIL&apos;s fictional worlds of spatial light and sound.
          </p>
        </div>
      </section>

      <section className="mx-auto w-full max-w-[440px]">
        <p className="eyebrow">A world apart</p>
        <h2 className="mt-3 font-display text-5xl text-[#f3f1ec]">
          {mode === "signin" ? "Welcome back." : "Begin your passage."}
        </h2>
        <p className="mt-3 text-sm leading-6 text-slate-400">
          Sign in to explore immersive, timed-entry experiences.
        </p>

        <div className="mt-8 grid grid-cols-2 rounded-full border border-white/10 bg-white/[0.025] p-1">
          {(["signin", "signup"] as const).map((item) => (
            <button
              key={item}
              onClick={() => {
                setMode(item);
                setError("");
              }}
              className={`rounded-full py-2.5 text-[10px] uppercase tracking-[0.18em] ${
                mode === item ? "bg-white/[0.1] text-white" : "text-slate-500"
              }`}
            >
              {item === "signin" ? "Sign in" : "Create account"}
            </button>
          ))}
        </div>

        <form className="mt-6 space-y-4" onSubmit={submit}>
          {mode === "signup" && (
            <label className="block space-y-2 text-xs text-slate-300">
              Your name
              <input
                className="input-dark"
                autoComplete="name"
                maxLength={120}
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="How should we welcome you?"
              />
            </label>
          )}
          <label className="block space-y-2 text-xs text-slate-300">
            Email address
            <input
              className="input-dark"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
            />
          </label>
          <label className="block space-y-2 text-xs text-slate-300">
            Password
            <input
              className="input-dark"
              type="password"
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              minLength={mode === "signup" ? 10 : 1}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={mode === "signup" ? "At least 10 characters" : "Your password"}
            />
          </label>

          {error && (
            <p role="alert" className="rounded-lg border border-rose-300/20 bg-rose-300/[0.06] px-4 py-3 text-sm text-rose-200">
              {error}
            </p>
          )}

          <button className="primary-button w-full" type="submit" disabled={busy}>
            {busy ? "One moment…" : mode === "signin" ? "Enter VEIL" : "Create account"}
            <span aria-hidden="true">→</span>
          </button>
        </form>

        <div className="mt-5 flex items-center justify-between gap-4 border-t border-white/[0.08] pt-5">
          <button
            className="text-left text-xs text-slate-400 underline decoration-white/20 underline-offset-4 hover:text-cyan-100"
            onClick={fillDemo}
            type="button"
          >
            Fill demo account
          </button>
          <span className="text-right text-[10px] uppercase tracking-[0.12em] text-slate-600">
            Fictional demo platform
          </span>
        </div>
        <p className="mt-7 text-center text-xs text-slate-500">
          By entering, you agree to wander a little.
        </p>
        <p className="mt-6 text-center">
          <Link href="/" className="text-[10px] uppercase tracking-[0.18em] text-slate-600 hover:text-slate-300">
            Explore the collection
          </Link>
        </p>
      </section>
    </main>
  );
}
