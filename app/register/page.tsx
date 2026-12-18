import { redirect } from "next/navigation";
import { LoginForm } from "@/components/LoginForm";
import { currentUserId } from "@/lib/auth";

export default async function RegisterPage() {
  if (await currentUserId()) redirect("/experiences");
  return <LoginForm initialMode="signup" />;
}
