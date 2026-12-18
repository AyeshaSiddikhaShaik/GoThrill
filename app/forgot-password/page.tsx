"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { GoThrillLogo } from "@/components/GoThrillLogo";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [emailTouched, setEmailTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [devResetLink, setDevResetLink] = useState("");

  const emailError =
    emailTouched && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      ? "Enter a valid email address."
      : "";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEmailTouched(true);
    setStatus("");
    setDevResetLink("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;

    setBusy(true);
    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email })
      });
      const result = await response.json();
      setStatus(
        result.message ||
          "If an account exists for that email, a password reset link has been sent."
      );
      if (typeof result.dev_reset_link === "string") {
        setDevResetLink(result.dev_reset_link);
      }
    } catch {
      setStatus(
        "If an account exists for that email, a password reset link has been sent."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-page gothrill-login">
      <div className="login-adventure-background" aria-hidden="true" />
      <section className="login-world" aria-label="GoThrill password recovery">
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
        <h2 className="gt-login-card-title">Forgot your password?</h2>
        <p className="gt-login-card-description">
          Enter your email and we’ll send reset instructions if an account exists.
        </p>

        <form className="gt-password-form" onSubmit={submit} noValidate>
          <label className="gt-login-field" htmlFor="forgot-email">
            Email address
            <input
              id="forgot-email"
              className="input-dark"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              onBlur={() => setEmailTouched(true)}
              aria-invalid={Boolean(emailError)}
              aria-describedby={emailError ? "forgot-email-error" : undefined}
              placeholder="you@example.com"
            />
            {emailError && (
              <span id="forgot-email-error" className="gt-field-error">
                {emailError}
              </span>
            )}
          </label>

          {status && <p className="gt-reset-status" role="status">{status}</p>}
          {devResetLink && (
            <p className="gt-dev-reset-link">
              Development reset link:{" "}
              <a href={devResetLink}>Open reset page</a>
            </p>
          )}

          <button className="primary-button w-full" type="submit" disabled={busy}>
            {busy && <span className="gt-button-spinner" aria-hidden="true" />}
            {busy ? "Sending…" : "Send reset link"}
            {!busy && <span aria-hidden="true">→</span>}
          </button>
        </form>
        <Link className="gt-guest-link" href="/login">Back to sign in</Link>
      </section>
    </main>
  );
}
