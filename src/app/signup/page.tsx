import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { AuthSplitShell } from "@/components/auth-shell";
import { SignupHero, SignupStrip } from "@/components/auth-hero";
import { getSession } from "@/lib/auth/session";

export default async function SignupPage() {
  if (await getSession()) redirect("/dashboard");
  return (
    <AuthSplitShell hero={<SignupHero />} strip={<SignupStrip />}>
      <AuthForm mode="signup" />
    </AuthSplitShell>
  );
}
