"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type KeyboardEvent } from "react";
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
  const [showPassword, setShowPassword] = useState(false);
  const [emailTouched, setEmailTouched] = useState(false);
  const [passwordTouched, setPasswordTouched] = useState(false);

  const emailError =
    emailTouched && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      ? "Enter a valid email address."
      : "";
  const passwordError =
    passwordTouched && !password ? "Password required." : "";

  function selectRoleFromKeyboard(
    event: KeyboardEvent<HTMLButtonElement>,
    optionRole: AccountRole
  ) {
    const options: AccountRole[] = ["EXPLORER", "ORGANIZER"];
    const currentIndex = options.indexOf(optionRole);
    let nextIndex = currentIndex;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = (currentIndex + 1) % options.length;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex = (currentIndex - 1 + options.length) % options.length;
    } else if (event.key !== "Enter" && event.key !== " ") {
      return;
    }
    event.preventDefault();
    const nextRole = event.key === "Enter" || event.key === " "
      ? optionRole
      : options[nextIndex];
    setRole(nextRole);
    setError("");
    const buttons = event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
      "[role='radio']"
    );
    buttons?.[options.indexOf(nextRole)]?.focus();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEmailTouched(true);
    setPasswordTouched(true);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/auth/${mode === "signin" ? "login" : "signup"}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(
          mode === "signin"
            ? { email, password }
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
        <h2 className="gt-login-card-title">
          {mode === "signin" ? "Welcome back" : "Ready to get out there?"}
        </h2>
        <p className="gt-login-card-description">
          {mode === "signin"
            ? "Welcome back. Sign in to continue your adventures."
            : "Choose how you want to use GoThrill. You can browse public adventures either way."}
        </p>

        <div
          className={`gt-role-collapse ${mode === "signup" ? "is-open" : ""}`}
          aria-hidden={mode !== "signup"}
        >
          <div className="gt-role-collapse-inner">
            <div className="gt-role-selector">
              <p className="gt-role-selector-label">What brings you to GoThrill?</p>
              <div
                className="gt-role-choice-grid"
                role="radiogroup"
                aria-label="Account type"
              >
                {accountRoles.map((option) => (
                  <button
                    type="button"
                    key={option.role}
                    role="radio"
                    aria-checked={role === option.role}
                    tabIndex={mode === "signup" && role === option.role ? 0 : -1}
                    className={`gt-role-choice ${role === option.role ? "selected" : ""}`}
                    onKeyDown={(event) => selectRoleFromKeyboard(event, option.role)}
                    onClick={() => {
                      setRole(option.role);
                      setError("");
                    }}
                  >
                    <span className="gt-role-check" aria-hidden="true" />
                    <strong>{option.title}</strong>
                    <span>{option.description}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className={`gt-auth-tabs ${mode === "signup" ? "signup-active" : ""}`}>
          {(["signin", "signup"] as const).map((item) => (
            <button
              key={item}
              type="button"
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
          <span className="gt-auth-pill" aria-hidden="true" />
        </div>

        <form className="mt-6 space-y-4" onSubmit={submit} noValidate>
          {mode === "signup" && (
            <label className="gt-login-field">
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
          <label className="gt-login-field" htmlFor="login-email">
            Email address
            <input
              id="login-email"
              className="input-dark"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(change) => setEmail(change.target.value)}
              onBlur={() => setEmailTouched(true)}
              aria-invalid={Boolean(emailError)}
              aria-describedby={emailError ? "login-email-error" : undefined}
              placeholder="you@example.com"
            />
            {emailError && <span id="login-email-error" className="gt-field-error">{emailError}</span>}
          </label>
          <label className="gt-login-field" htmlFor="login-password">
            Password
            <span className="gt-password-wrap">
              <input
                id="login-password"
                className="input-dark"
                type={showPassword ? "text" : "password"}
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
                minLength={mode === "signup" ? 10 : 1}
                required
                value={password}
                onChange={(change) => setPassword(change.target.value)}
                onBlur={() => setPasswordTouched(true)}
                aria-invalid={Boolean(passwordError)}
                aria-describedby={passwordError ? "login-password-error" : undefined}
                placeholder={mode === "signin" ? "Your password" : "At least 10 characters"}
              />
              <button
                type="button"
                className="gt-password-toggle"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((visible) => !visible)}
              >
                {showPassword ? (
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 10.7a2 2 0 0 0 2.7 2.7M9.8 5.2A10.9 10.9 0 0 1 12 5c5.5 0 9 7 9 7a15.8 15.8 0 0 1-2.1 3.1M6.6 6.6C4.2 8.2 3 12 3 12s3.5 7 9 7a9.7 9.7 0 0 0 4-.8" /></svg>
                ) : (
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12s3.5-7 9-7 9 7 9 7-3.5 7-9 7-9-7-9-7Z" /><circle cx="12" cy="12" r="3" /></svg>
                )}
              </button>
            </span>
            {passwordError && <span id="login-password-error" className="gt-field-error">{passwordError}</span>}
          </label>

          {mode === "signin" && (
            <Link className="gt-forgot-password" href="/forgot-password">Forgot password?</Link>
          )}

          {error && <p role="alert" className="gt-server-error">{error}</p>}

          <button className="primary-button w-full" type="submit" disabled={busy}>
            {busy && <span className="gt-button-spinner" aria-hidden="true" />}
            {busy ? "One moment…" : mode === "signin" ? "Sign in to GoThrill" : "Create my account"}
            {!busy && <span aria-hidden="true">→</span>}
          </button>
        </form>

        <div className="gt-login-divider"><span>or</span></div>
        <button
          type="button"
          className="gt-google-button"
          onClick={() =>
            setError(
              "Google sign-in is not configured in this demo yet. Please sign in with email and password."
            )
          }
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.5-.2-2.2H12v4.2h5.4a4.6 4.6 0 0 1-2 3v2.6h3.3c1.9-1.8 2.9-4.4 2.9-7.6Z" />
            <path fill="#34A853" d="M12 22c2.7 0 5-.9 6.7-2.4l-3.3-2.6c-.9.6-2.1 1-3.4 1-2.6 0-4.8-1.8-5.6-4.2H3v2.7A10 10 0 0 0 12 22Z" />
            <path fill="#FBBC05" d="M6.4 13.8a6 6 0 0 1 0-3.6V7.5H3a10 10 0 0 0 0 9l3.4-2.7Z" />
            <path fill="#EA4335" d="M12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3 7.5l3.4 2.7C7.2 7.8 9.4 6 12 6Z" />
          </svg>
          Continue with Google
        </button>
        <Link className="gt-guest-link" href="/">Browse adventures as a guest</Link>
      </section>
    </main>
  );
}
