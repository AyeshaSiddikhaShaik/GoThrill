import { redirect } from "next/navigation";
import { currentUserId } from "@/lib/auth";
import { ExperienceCatalog } from "@/components/ExperienceCatalog";

export default async function Home() {
  if (!(await currentUserId())) redirect("/login");
  return <ExperienceCatalog />;
}
