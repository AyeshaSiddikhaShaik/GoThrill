import { redirect } from "next/navigation";
import { HostForm } from "@/components/HostForm";
import { currentUserId, currentUserRole } from "@/lib/auth";

export default async function HostPage() {
  if (!(await currentUserId())) redirect("/login");
  if ((await currentUserRole()) !== "ORGANIZER") redirect("/experiences");
  return (
    <main className="gt-host-page">
      <header className="gt-host-intro">
        <p className="gt-eyebrow">For the ones who lead the way</p>
        <h1 className="gt-host-heading">
          Put an adventure <span>on the map.</span>
        </h1>
        <p className="gt-host-description">
          Publish a session with a fixed capacity, meeting point, and start time.
          Live availability stays connected to the existing booking system.
        </p>
        <div className="gt-host-note">
          One session.<br />A real seat limit.<br />A day worth talking about.
        </div>
      </header>
      <HostForm />
    </main>
  );
}
