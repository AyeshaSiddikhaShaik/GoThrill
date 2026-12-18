"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { GoThrillLogo } from "@/components/GoThrillLogo";

type Mode = "signin" | "signup";
type AccountRole = "EXPLORER" | "ORGANIZER";

const accountRoles: { role: AccountRole; title: string; description: string }[] = [
  {
    role: "EXPLORER",
    title: "Adventure Explorer",
    description: "I want to find and book an adventure"
  },
  {
    role: "ORGANIZER",
    title: "Organizer",
    description: "I run adventures and want to list my sessions"
  }
];

export function LoginForm({ initialMode = "signin" }: { initialMode?: Mode }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [role, setRole] = useState<AccountRole>("EXPLORER");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/auth/${mode === "signin" ? "login" : "signup"}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(
          mode === "signin"
            ? { email, password, role }
            : { name, email, password, role }
        )
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error || "We couldn't sign you in. Please try again.");
        return;
      }

      sessionStorage.setItem("gothrill_entrance_pending", "1");
      sessionStorage.setItem("gothrill_welcome_name", result.user?.name || name || "Explorer");
      sessionStorage.setItem("gothrill_welcome_role", role);
      router.push(role === "ORGANIZER" ? "/host" : "/experiences");
      router.refresh();
    } catch {
      setError("Connection interrupted. Please check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-page gothrill-login">
      <div className="login-adventure-background" aria-hidden="true" />
      <section className="login-world" aria-label="GoThrill adventure welcome">
        <div className="login-world-copy">
          <p className="eyebrow">YOUR NEXT OUT-THERE STORY</p>
          <h1>Find your<br /><em>kind of wild.</em></h1>
          <p>Real sessions. Live seats. A little more sky, water and open trail.</p>
        </div>
      </section>

      <section className="login-panel">
        <div className="gt-login-brand">
          <GoThrillLogo className="gt-login-brand-logo" />
          <span><strong>Go<em>Thrill</em></strong><small>Book the bold stuff.</small></span>
        </div>
        <p className="eyebrow">GOTHRILL · BOOK THE BOLD STUFF.</p>
        <h2 className="gt-login-card-title">
          {mode === "signin" ? "Ready to get out there?" : "Your next story starts here."}
        </h2>
        <p className="gt-login-card-description">
          Choose how you want to use GoThrill. You can browse public adventures either way.
        </p>

        <fieldset className="gt-role-selector">
          <legend>What brings you to GoThrill?</legend>
          <div className="gt-role-choice-grid">
            {accountRoles.map((option) => (
              <button
                type="button"
                key={option.role}
                className={`gt-role-choice ${role === option.role ? "selected" : ""}`}
                aria-pressed={role === option.role}
                onClick={() => {
                  setRole(option.role);
                  setError("");
                }}
              >
                <strong>{option.title}</strong>
                <span>{option.description}</span>
              </button>
            ))}
          </div>
        </fieldset>

        <div className="gt-auth-tabs">
          {(["signin", "signup"] as const).map((item) => (
            <button
              key={item}
              onClick={() => {
                setMode(item);
                setError("");
              }}
              className={`gt-auth-tab ${mode === item ? "active" : ""}`}
              aria-pressed={mode === item}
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
                onChange={(change) => setName(change.target.value)}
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
              onChange={(change) => setEmail(change.target.value)}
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
              onChange={(change) => setPassword(change.target.value)}
              placeholder={mode === "signup" ? "At least 10 characters" : "Your password"}
            />
          </label>

          {error && (
            <p role="alert" className="rounded-lg border border-rose-300/20 bg-rose-300/[0.06] px-4 py-3 text-sm text-rose-200">
              {error}
            </p>
          )}

          <button className="primary-button w-full" type="submit" disabled={busy}>
            {busy ? "One moment…" : mode === "signin" ? "Sign in to GoThrill" : "Create account"}
            <span aria-hidden="true">→</span>
          </button>
        </form>
      </section>
    </main>
  );
}
