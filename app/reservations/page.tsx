import { redirect } from "next/navigation";
import { ReservationsManager } from "@/components/ReservationsManager";
import { currentUserId } from "@/lib/auth";

export default async function ReservationsPage() {
  if (!(await currentUserId())) redirect("/login");
  return <ReservationsManager />;
}
