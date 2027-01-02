"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type KeyboardEvent } from "react";
import { Eye, EyeOff, TriangleAlert } from "lucide-react";
import { authClient } from "@/lib/auth/client";
import { authCopy as copy } from "@/lib/copy";
import { useHydrated } from "@/hooks/use-hydrated";
import { cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel, FieldDescription } from "@/components/ui/field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { EmailCodeStep } from "@/components/email-code-step";

export const fieldInput = "h-11.5 rounded-xl bg-card px-3.5 dark:bg-input/30";
export const tallButton = "h-11.5 w-full rounded-xl text-[14.5px]";

export function PasswordInput({
  id,
  name,
  visible,
  onToggle,
  capsLock,
  onCapsLock,
  autoComplete,
  minLength,
}: {
  id: string;
  name: string;
  visible: boolean;
  onToggle: () => void;
  capsLock: boolean;
  onCapsLock: (on: boolean) => void;
  autoComplete: string;
  minLength?: number;
}) {
  const hintId = `${id}-caps`;
  const readCaps = (event: KeyboardEvent<HTMLInputElement>) =>
    onCapsLock(event.getModifierState("CapsLock"));
  return (
    <>
      <div className="relative">
        <Input
          className={cn(fieldInput, "pr-12")}
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          required
          minLength={minLength}
          maxLength={128}
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-describedby={capsLock ? hintId : undefined}
          onKeyDown={readCaps}
          onKeyUp={readCaps}
          onBlur={() => onCapsLock(false)}
        />
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="absolute inset-y-0 right-1.5 my-auto rounded-lg text-muted-foreground"
          aria-label={visible ? copy.hidePassword : copy.showPassword}
          aria-pressed={visible}
          aria-controls={id}
          onClick={onToggle}
        >
          {visible ? <EyeOff /> : <Eye />}
        </Button>
      </div>
      <p
        id={hintId}
        aria-live="polite"
        className={cn(
          "m-0 flex items-center gap-1.5 text-xs text-warning",
          !capsLock && "hidden",
        )}
      >
        <TriangleAlert aria-hidden="true" className="size-3.5" />
        {capsLock ? copy.capsLock : null}
      </p>
    </>
  );
}

export function AuthCard({ mode, email: invitedEmail }: { mode: "login" | "signup"; email?: string }) {
  const router = useRouter();
  // Inputs work from first paint; only the buttons wait for JavaScript, so a
  // pre-hydration submit can never post credentials as a plain form.
  const hydrated = useHydrated();
  const signup = mode === "signup";
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockField, setCapsLockField] = useState<string | null>(null);
  const [codeEmail, setCodeEmail] = useState<string | null>(null);

  const capsLockFor = (field: string) => ({
    capsLock: capsLockField === field,
    onCapsLock: (on: boolean) =>
      setCapsLockField((current) => (on ? field : current === field ? null : current)),
  });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError(null);
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "")
      .trim()
      .toLowerCase();
    const password = String(data.get("password") ?? "");
    const name = String(data.get("name") ?? "").trim();
    if (signup && !name) {
      setError(copy.invalidName);
      return;
    }
    if (signup && password !== data.get("confirmPassword")) {
      setError(copy.passwordMismatch);
      return;
    }
    setPending(true);
    try {
      const result = signup
        ? await authClient.signUp.email({ name, email, password })
        : await authClient.signIn.email({ email, password });
      if (result.error?.code === "EMAIL_UNVERIFIED") {
        // The password was right; send a fresh code and continue on the code step.
        await authClient.resendCode({ email });
        setCodeEmail(email);
        setPending(false);
        return;
      }
      if (result.error) {
        const code = result.error.code ?? "";
        const message =
          result.error.status === 429
            ? copy.rateLimited
            : code === "INVALID_CREDENTIALS"
              ? copy.invalidCredentials
              : code === "ACCOUNT_CONFLICT"
                ? copy.duplicateEmail
                : code.startsWith("PASSWORD_TOO_")
                  ? copy.invalidPassword
                  : copy.requestFailed;
        setError(message);
        setPending(false);
        return;
      }
      if (signup) {
        setCodeEmail(result.data.email ?? email);
        setPending(false);
        return;
      }
      router.replace("/dashboard");
      router.refresh();
    } catch {
      setError(copy.requestFailed);
      setPending(false);
    }
  }

  if (codeEmail) return <EmailCodeStep email={codeEmail} onChangeEmail={() => setCodeEmail(null)} />;

  return (
    <div className="flex w-full flex-col gap-7">
      <div className="flex flex-col gap-2">
        <h1 className="m-0 text-[28px] leading-tight font-semibold tracking-[-0.03em] min-[900px]:text-[32px]">
          {signup ? copy.signupTitle : copy.loginTitle}
        </h1>
        <p className="m-0 text-sm text-muted-foreground">
          {signup ? copy.signupDescription : copy.loginDescription}
        </p>
      </div>
      <form
        method="post"
        onSubmit={submit}
        aria-busy={pending}
        className="flex flex-col gap-4"
      >
        <fieldset disabled={pending} className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0">
          {signup && (
            <Field className="gap-2">
              <FieldLabel htmlFor="name">{copy.name}</FieldLabel>
              <Input
                className={fieldInput}
                id="name"
                name="name"
                autoComplete="name"
                required
                maxLength={200}
              />
            </Field>
          )}
          <Field className="gap-2">
            <FieldLabel htmlFor="email">{copy.email}</FieldLabel>
            <Input
              className={fieldInput}
              id="email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete={signup ? "email" : "username"}
              autoCapitalize="none"
              spellCheck={false}
              required
              maxLength={320}
              defaultValue={invitedEmail}
            />
          </Field>
          {/* Grid keeps "Forgot?" on the label row while it follows the input in tab order. */}
          <Field className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 *:col-span-full">
            <FieldLabel htmlFor="password" className="col-[1]! row-start-1">
              {copy.password}
            </FieldLabel>
            <PasswordInput
              id="password"
              name="password"
              visible={showPassword}
              onToggle={() => setShowPassword((value) => !value)}
              autoComplete={signup ? "new-password" : "current-password"}
              minLength={signup ? 8 : undefined}
              {...capsLockFor("password")}
            />
            {signup && <FieldDescription className="m-0!">{copy.passwordHint}</FieldDescription>}
            {!signup && (
              <Link
                className="col-[2]! row-start-1 w-auto! text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                href="/forgot-password"
                aria-label={copy.forgotPassword}
              >
                {copy.forgotShort}
              </Link>
            )}
          </Field>
          {signup && (
            <Field className="gap-2">
              <FieldLabel htmlFor="confirm-password">{copy.confirmPassword}</FieldLabel>
              <PasswordInput
                id="confirm-password"
                name="confirmPassword"
                visible={showPassword}
                onToggle={() => setShowPassword((value) => !value)}
                autoComplete="new-password"
                minLength={8}
                {...capsLockFor("confirm-password")}
              />
            </Field>
          )}
        </fieldset>
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <Button
          className={cn(tallButton, "mt-1")}
          type="submit"
          loading={pending}
          disabled={!hydrated || pending}
        >
          {signup ? copy.signup : copy.login}
        </Button>
      </form>
      <p className="m-0 text-center text-[13.5px] text-muted-foreground">
        {signup ? copy.existingAccount : copy.newAccount}{" "}
        <Link
          className="font-semibold text-foreground underline-offset-4 hover:underline"
          href={signup ? "/login" : "/signup"}
        >
          {signup ? copy.loginLink : copy.signupLink}
        </Link>
      </p>
    </div>
  );
}
