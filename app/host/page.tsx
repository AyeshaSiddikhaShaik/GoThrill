import { redirect } from "next/navigation";
import { HostForm } from "@/components/HostForm";
import { currentUserId } from "@/lib/auth";

export default async function HostPage() {
  if (!(await currentUserId())) redirect("/login");
  return (
    <main className="page-shell grid gap-10 pb-24 pt-12 lg:grid-cols-[0.75fr_1.25fr] lg:pt-16">
      <header>
        <p className="eyebrow">For the ones who imagine</p>
        <h1 className="mt-4 font-display text-5xl leading-[0.98] text-[#f4f2ee] sm:text-6xl">
          Make a world <span className="text-cyan-100/80">of your own.</span>
        </h1>
        <p className="mt-5 max-w-md text-sm leading-7 text-slate-400">
          Shape a timed-entry experience, set its capacity, and invite others into your imagined space.
        </p>
        <div className="mt-9 hidden border-l border-cyan-100/25 pl-4 text-xs leading-6 text-slate-500 lg:block">
          One room.<br />A limited number of moments.<br />An entirely different elsewhere.
        </div>
      </header>
      <HostForm />
    </main>
  );
}
