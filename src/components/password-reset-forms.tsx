"use client";

import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { authClient } from "@/lib/auth/client";
import { authCopy as copy } from "@/lib/copy";
import { useHydrated } from "@/hooks/use-hydrated";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel, FieldDescription } from "@/components/ui/field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { fieldInput, PasswordInput, tallButton } from "@/components/auth-card";

const textLink = "font-semibold text-foreground underline-offset-4 hover:underline";

function Step({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <div className="flex w-full flex-col gap-7">
      <div className="flex flex-col gap-2">
        <h1 className="m-0 text-[26px] leading-tight font-semibold tracking-[-0.03em]">{title}</h1>
        <p className="m-0 text-sm text-muted-foreground">{description}</p>
      </div>
      {children}
    </div>
  );
}

function errorMessage(status: number) {
  return status === 429 ? copy.rateLimited : copy.requestFailed;
}

export function ForgotPasswordForm() {
  const hydrated = useHydrated();
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const email = String(new FormData(event.currentTarget).get("email") ?? "").trim().toLowerCase();
    setPending(true);
    setError(null);
    try {
      const result = await authClient.forgotPassword({ email });
      if (result.error) setError(errorMessage(result.error.status));
      else setSent(true);
    } catch {
      setError(copy.requestFailed);
    }
    setPending(false);
  }

  return (
    <Step title={copy.forgotTitle} description={copy.forgotDescription}>
      {sent ? (
        <Alert>
          <AlertDescription role="status">{copy.resetLinkSent}</AlertDescription>
        </Alert>
      ) : (
        <form method="post" onSubmit={submit} aria-busy={pending} className="flex flex-col gap-4">
          <Field className="gap-2">
            <FieldLabel htmlFor="email">{copy.email}</FieldLabel>
            <Input className={fieldInput} id="email" name="email" type="email" inputMode="email" autoComplete="username"
              autoCapitalize="none" spellCheck={false} required maxLength={320} disabled={pending} />
          </Field>
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <Button className={tallButton} type="submit" loading={pending} disabled={!hydrated || pending}>
            {copy.sendResetLink}
          </Button>
        </form>
      )}
      <p className="m-0 text-center text-[13.5px]">
        <Link className={textLink} href="/login">{copy.backToLogin}</Link>
      </p>
    </Step>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const hydrated = useHydrated();
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);
  const [invalid, setInvalid] = useState(!token);
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    const password = String(data.get("password") ?? "");
    if (password !== data.get("confirmPassword")) {
      setError(copy.passwordMismatch);
      return;
    }
    setPending(true);
    setError(null);
    try {
      const result = await authClient.resetPassword({ token, password });
      if (result.error?.code === "RESET_LINK_INVALID") setInvalid(true);
      else if (result.error) setError(errorMessage(result.error.status));
      else setSaved(true);
    } catch {
      setError(copy.requestFailed);
    }
    setPending(false);
  }

  if (invalid)
    return (
      <Step title={copy.resetTitle} description={copy.invalidResetLink}>
        <Button className={tallButton} nativeButton={false} render={<Link href="/forgot-password" />}>{copy.requestNewLink}</Button>
      </Step>
    );
  if (saved)
    return (
      <Step title={copy.resetTitle} description={copy.passwordSaved}>
        <Button className={tallButton} nativeButton={false} render={<Link href="/login" />}>{copy.loginLink}</Button>
      </Step>
    );
  const caps = { capsLock, onCapsLock: setCapsLock };
  return (
    <Step title={copy.resetTitle} description={copy.resetDescription}>
      <form method="post" onSubmit={submit} aria-busy={pending} className="flex flex-col gap-4">
        <fieldset disabled={pending} className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0">
          <Field className="gap-2">
            <FieldLabel htmlFor="password">{copy.newPassword}</FieldLabel>
            <PasswordInput id="password" name="password" visible={showPassword} onToggle={() => setShowPassword((value) => !value)}
              autoComplete="new-password" minLength={8} {...caps} />
            <FieldDescription className="m-0!">{copy.passwordHint}</FieldDescription>
          </Field>
          <Field className="gap-2">
            <FieldLabel htmlFor="confirm-password">{copy.confirmPassword}</FieldLabel>
            <PasswordInput id="confirm-password" name="confirmPassword" visible={showPassword}
              onToggle={() => setShowPassword((value) => !value)} autoComplete="new-password" minLength={8} {...caps} />
          </Field>
        </fieldset>
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <Button className={tallButton} type="submit" loading={pending} disabled={!hydrated || pending}>
          {copy.savePassword}
        </Button>
      </form>
    </Step>
  );
}
