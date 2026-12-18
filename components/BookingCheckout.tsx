"use client";

import { useEffect, useState, type FormEvent } from "react";
import { formatRupees } from "@/components/AdventureArtwork";
import {
  calculateOffer,
  type BookingDetails
} from "@/lib/booking";

const quickOffers = ["THRILL10", "FIRSTADV50", "WEEKEND15"];

export function BookingCheckout({
  seats,
  price,
  startsAt,
  busy,
  onConfirm
}: {
  seats: number;
  price?: number;
  startsAt: string;
  busy: boolean;
  onConfirm: (details: BookingDetails) => void;
}) {
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [participants, setParticipants] = useState<string[]>([]);
  const [coupon, setCoupon] = useState("");
  const [formError, setFormError] = useState("");
  const subtotal = (price ?? 0) * seats;
  const offer = calculateOffer(coupon, subtotal, startsAt);
  const total = Math.max(0, subtotal - offer.discount);

  useEffect(() => {
    setParticipants((current) =>
      Array.from({ length: seats }, (_, index) => current[index] ?? "")
    );
  }, [seats]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    if (participants.length !== seats || participants.some((person) => !person.trim())) {
      setFormError(`Add a name for each of the ${seats} seats.`);
      return;
    }
    if (offer.error) {
      setFormError(offer.error);
      return;
    }
    onConfirm({
      contact_name: name.trim(),
      contact_mobile: mobile.trim(),
      contact_email: email.trim(),
      participants: participants.map((person) => person.trim()),
      coupon_code: offer.code,
      payment_method: "PAY_AT_BASE"
    });
  }

  return (
    <form className="gt-checkout" onSubmit={submit}>
      <div className="gt-checkout-heading">
        <p className="gt-eyebrow">One last step</p>
        <h3>Your explorer details</h3>
        <p>We’ll use these details for your booking confirmation.</p>
      </div>
      <div className="gt-checkout-contact">
        <label className="gt-form-field">
          Primary contact name
          <input className="gt-input" autoComplete="name" maxLength={120} required value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <label className="gt-form-field">
          Mobile number
          <input className="gt-input" autoComplete="tel" type="tel" pattern="\+?[0-9][0-9 ()-]{6,19}" title="Enter a valid phone number including country code if needed" required value={mobile} onChange={(event) => setMobile(event.target.value)} placeholder="+91 98765 43210" />
        </label>
        <label className="gt-form-field">
          Email address
          <input className="gt-input" autoComplete="email" type="email" maxLength={254} required value={email} onChange={(event) => setEmail(event.target.value)} />
        </label>
      </div>

      <fieldset className="gt-participant-fields">
        <legend>Participants · {seats} {seats === 1 ? "seat" : "seats"}</legend>
        {participants.map((participant, index) => (
          <label className="gt-form-field" key={index}>
            Explorer {index + 1}
            <input
              className="gt-input"
              maxLength={120}
              required
              value={participant}
              onChange={(event) => setParticipants((current) =>
                current.map((person, personIndex) =>
                  personIndex === index ? event.target.value : person
                )
              )}
              placeholder="Participant name"
            />
          </label>
        ))}
      </fieldset>

      {price !== undefined && (
        <section className="gt-offer-panel" aria-label="Offers and price">
          <div className="gt-offer-heading">
            <div><p className="gt-eyebrow">A little more thrill</p><strong>Offers &amp; promo codes</strong></div>
            <span>Choose an offer</span>
          </div>
          <div className="gt-offer-strip">
            {quickOffers.map((code) => (
              <button
                className={coupon.trim().toUpperCase() === code ? "active" : ""}
                key={code}
                type="button"
                onClick={() => setCoupon((current) => current.trim().toUpperCase() === code ? "" : code)}
              >
                {code}
              </button>
            ))}
          </div>
          <label className="gt-form-field">
            Promo code
            <input className="gt-input" autoCapitalize="characters" maxLength={24} value={coupon} onChange={(event) => setCoupon(event.target.value)} placeholder="Enter a code" />
          </label>
          {offer.error && <p className="gt-offer-error" role="status">{offer.error}</p>}
          <div className="gt-price-breakdown">
            <span>Session subtotal <strong>{formatRupees(subtotal)}</strong></span>
            {offer.discount > 0 && <span>Offer · {offer.code} <strong>−{formatRupees(offer.discount)}</strong></span>}
            <span className="gt-total-line">Total payable <strong>{formatRupees(total)}</strong></span>
          </div>
        </section>
      )}

      <fieldset className="gt-payment-methods">
        <legend>Demo payment</legend>
        <p>This simulates payment confirmation only. No real payment is collected or charged.</p>
      </fieldset>
      {formError && <p role="alert" className="gt-checkout-error">{formError}</p>}
      <button className="gt-button gt-button-full" type="submit" disabled={busy || Boolean(offer.error)}>
        {busy ? "Simulating payment…" : "Simulate payment"}
      </button>
      <p className="gt-booking-hint">Demo checkout only · this confirms your seat hold without a real charge.</p>
    </form>
  );
}
