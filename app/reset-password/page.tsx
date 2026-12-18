"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { GoThrillLogo } from "@/components/GoThrillLogo";

function ResetPasswordForm({ initialToken }: { initialToken: string }) {
  const [token, setToken] = useState(initialToken);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [confirmationTouched, setConfirmationTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  const passwordError =
    passwordTouched &&
    (password.length < 10 ||
      new TextEncoder().encode(password).byteLength > 72)
      ? "Use 10–72 characters for your password."
      : "";
  const confirmationError =
    confirmationTouched && confirmation !== password
      ? "Passwords do not match."
      : "";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordTouched(true);
    setConfirmationTouched(true);
    setError("");
    setStatus("");
    if (
      password.length < 10 ||
      new TextEncoder().encode(password).byteLength > 72 ||
      confirmation !== password ||
      !token
    ) {
      return;
    }

    setBusy(true);
    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, password })
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error || "This reset link is invalid or has expired.");
        return;
      }
      setStatus(result.message || "Password reset successfully.");
    } catch {
      setError("Connection interrupted. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-page gothrill-login">
      <div className="login-adventure-background" aria-hidden="true" />
      <section className="login-world" aria-label="GoThrill password reset">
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
        <h2 className="gt-login-card-title">Reset your password</h2>
        <p className="gt-login-card-description">
          Choose a strong new password to secure your GoThrill account.
        </p>

        <form className="gt-password-form" onSubmit={submit} noValidate>
          {!initialToken && (
            <label className="gt-login-field" htmlFor="reset-token">
              Reset token
              <input
                id="reset-token"
                className="input-dark"
                type="text"
                required
                value={token}
                onChange={(event) => setToken(event.target.value)}
                placeholder="Paste your reset token"
              />
            </label>
          )}

          <label className="gt-login-field" htmlFor="reset-password">
            New password
            <input
              id="reset-password"
              className="input-dark"
              type="password"
              autoComplete="new-password"
              minLength={10}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              onBlur={() => setPasswordTouched(true)}
              aria-invalid={Boolean(passwordError)}
              aria-describedby={passwordError ? "reset-password-error" : undefined}
              placeholder="At least 10 characters"
            />
            {passwordError && (
              <span id="reset-password-error" className="gt-field-error">
                {passwordError}
              </span>
            )}
          </label>

          <label className="gt-login-field" htmlFor="reset-confirmation">
            Confirm new password
            <input
              id="reset-confirmation"
              className="input-dark"
              type="password"
              autoComplete="new-password"
              required
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              onBlur={() => setConfirmationTouched(true)}
              aria-invalid={Boolean(confirmationError)}
              aria-describedby={
                confirmationError ? "reset-confirmation-error" : undefined
              }
              placeholder="Repeat your new password"
            />
            {confirmationError && (
              <span id="reset-confirmation-error" className="gt-field-error">
                {confirmationError}
              </span>
            )}
          </label>

          {error && <p className="gt-server-error" role="alert">{error}</p>}
          {status && <p className="gt-reset-status" role="status">{status}</p>}

          <button className="primary-button w-full" type="submit" disabled={busy}>
            {busy && <span className="gt-button-spinner" aria-hidden="true" />}
            {busy ? "Resetting…" : "Reset password"}
            {!busy && <span aria-hidden="true">→</span>}
          </button>
        </form>
        <Link className="gt-guest-link" href="/login">Back to sign in</Link>
      </section>
    </main>
  );
}

function ResetPasswordPage() {
  const searchParams = useSearchParams();
  return <ResetPasswordForm initialToken={searchParams.get("token") ?? ""} />;
}

export default function ResetPasswordRoute() {
  return (
    <Suspense fallback={<main className="login-page gothrill-login" />}>
      <ResetPasswordPage />
    </Suspense>
  );
}
