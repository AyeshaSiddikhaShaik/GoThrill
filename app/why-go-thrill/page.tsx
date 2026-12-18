import Link from "next/link";
import { GoThrillLogo } from "@/components/GoThrillLogo";

const principles = [
  {
    number: "01",
    title: "Meet the people who know the place.",
    description: "Every session is published by its organizer. Check their local experience, credentials and contact details, and ask questions before you travel."
  },
  {
    number: "02",
    title: "Know what the adventure asks of you.",
    description: "Read the listing for age, fitness, weather and equipment requirements. Confirm that safety gear and a pre-activity briefing are included with the operator."
  },
  {
    number: "03",
    title: "A seat is held, not guessed.",
    description: "Live session inventory is reserved in a short, timed hold. Your booking is confirmed only when you complete the confirmation step before the hold expires."
  },
  {
    number: "04",
    title: "Clear terms before you set out.",
    description: "Review the organizer's session details and cancellation terms. When an organizer cancels a session, eligible bookings can request a refund; this demo records requests but does not transfer money."
  }
];

export default function WhyGoThrillPage() {
  return (
    <main className="gt-why-page">
      <section className="gt-why-hero">
        <GoThrillLogo className="gt-why-logo" />
        <p className="gt-eyebrow">Good adventures start with good information</p>
        <h1>Go farther.<br /><em>Feel ready.</em></h1>
        <p>We bring real, organizer-published outdoor sessions and live seat holds together, so you can spend less time guessing and more time getting out there.</p>
      </section>
      <section className="gt-why-grid" aria-label="Our booking principles">
        {principles.map((principle) => (
          <article className="gt-why-card" key={principle.number}>
            <span>{principle.number}</span>
            <h2>{principle.title}</h2>
            <p>{principle.description}</p>
          </article>
        ))}
      </section>
      <section className="gt-why-note">
        <div>
          <p className="gt-eyebrow">Honest by design</p>
          <h2>Trust the details you can verify.</h2>
          <p>GoThrill currently does not publish independent guide certifications, equipment inspections, or verified explorer ratings. Check those details directly with the session organizer before booking; ratings will appear here when verified review data is available.</p>
        </div>
        <Link href="/experiences" className="gt-button">Explore adventures <span aria-hidden="true">→</span></Link>
      </section>
    </main>
  );
}
