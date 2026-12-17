import { requireSession } from "@/lib/auth/session";
import { readGoogleAuthConfig } from "@/lib/auth/config";
import { googleAuthError } from "@/lib/auth/google";
import { authCopy as copy } from "@/lib/copy";
import { GoogleAccount } from "@/components/google-account";
import { SectionBlock } from "@/components/section-block";

export default async function AccountSettingsPage({ searchParams }: {
  searchParams: Promise<{ error?: string }>;
}) {
  const [{ user }, { error }] = await Promise.all([requireSession(), searchParams]);
  return (
    <SectionBlock title={copy.accountSettings} description={copy.accountSettingsDescription}>
      <GoogleAccount
        email={user.email}
        enabled={Boolean(readGoogleAuthConfig())}
        linked={user.googleLinked}
        initialError={googleAuthError(error)}
      />
    </SectionBlock>
  );
}
