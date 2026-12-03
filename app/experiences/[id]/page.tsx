import { redirect } from "next/navigation";
import { ExperienceDetail } from "@/components/ExperienceDetail";
import { currentUserId } from "@/lib/auth";

export default async function ExperiencePage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  if (!(await currentUserId())) redirect("/login");
  const { id } = await params;
  return <ExperienceDetail id={id} />;
}
