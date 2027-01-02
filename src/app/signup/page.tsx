import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { AuthSplitShell } from "@/components/auth-shell";
import { SignupHero, SignupStrip } from "@/components/auth-hero";
import { getSession } from "@/lib/auth/session";

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ email?: string | string[] }> }) {
  if (await getSession()) redirect("/dashboard");
  const { email } = await searchParams;
  return (
    <AuthSplitShell hero={<SignupHero />} strip={<SignupStrip />}>
      <AuthForm mode="signup" email={typeof email === "string" ? email : undefined} />
    </AuthSplitShell>
  );
}
