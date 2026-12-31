import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { AuthSplitShell } from "@/components/auth-shell";
import { LoginHero, LoginStrip } from "@/components/auth-hero";
import { getSession } from "@/lib/auth/session";

export default async function LoginPage() {
  if (await getSession()) redirect("/dashboard");
  return (
    <AuthSplitShell hero={<LoginHero />} strip={<LoginStrip />}>
      <AuthForm mode="login" />
    </AuthSplitShell>
  );
}
