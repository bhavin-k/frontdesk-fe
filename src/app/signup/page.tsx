import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { AuthSplitShell } from "@/components/auth-shell";
import { SignupHero, SignupStrip } from "@/components/auth-hero";
import { getSession } from "@/lib/auth/session";
import { readGoogleAuthConfig } from "@/lib/auth/config";
import { googleAuthError } from "@/lib/auth/google";

export default async function SignupPage({ searchParams }: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (await getSession()) redirect("/dashboard");
  const { error } = await searchParams;
  return (
    <AuthSplitShell hero={<SignupHero />} strip={<SignupStrip />}>
      <AuthForm mode="signup" googleEnabled={Boolean(readGoogleAuthConfig())} initialError={googleAuthError(error)} />
    </AuthSplitShell>
  );
}
