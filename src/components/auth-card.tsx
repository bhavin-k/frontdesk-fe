"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useState,
  useSyncExternalStore,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { Eye, EyeOff, TriangleAlert } from "lucide-react";
import { authClient } from "@/lib/auth/client";
import { authCopy as copy } from "@/lib/copy";
import { useHydrated } from "@/hooks/use-hydrated";
import { cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel, FieldDescription } from "@/components/ui/field";
import { Alert, AlertDescription } from "@/components/ui/alert";

type SignInMethod = "google" | "email";

const LAST_METHOD_KEY = "frontdesk.lastSignInMethod";

// The "Last used" hint is a nicety: any storage failure (private mode, blocked cookies) just hides it.
function readLastMethod(): SignInMethod | null {
  try {
    const value = window.localStorage.getItem(LAST_METHOD_KEY);
    return value === "google" || value === "email" ? value : null;
  } catch {
    return null;
  }
}

function rememberMethod(method: SignInMethod) {
  try {
    window.localStorage.setItem(LAST_METHOD_KEY, method);
  } catch {
    // Storage unavailable: nothing to remember.
  }
}

const subscribeNever = () => () => {};
const serverMethod = () => null;

function useLastMethod() {
  return useSyncExternalStore(subscribeNever, readLastMethod, serverMethod);
}

const fieldInput = "h-11.5 rounded-xl bg-card px-3.5 dark:bg-input/30";
const tallButton = "h-11.5 w-full rounded-xl text-[14.5px]";

function LastUsedBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "rounded-full bg-success/15 px-2 py-0.5 text-[10.5px] leading-normal font-semibold text-success",
        className,
      )}
    >
      {copy.lastUsed}
    </span>
  );
}

function GoogleIcon() {
  return (
    <svg className="size-4.5" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

function PasswordInput({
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

export function AuthCard({ mode, googleEnabled = false, initialError = null }: {
  mode: "login" | "signup";
  googleEnabled?: boolean;
  initialError?: string | null;
}) {
  const router = useRouter();
  // Inputs work from first paint; only the buttons wait for JavaScript, so a
  // pre-hydration submit can never post credentials as a plain form.
  const hydrated = useHydrated();
  const lastMethod = useLastMethod();
  const signup = mode === "signup";
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [googlePending, setGooglePending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockField, setCapsLockField] = useState<string | null>(null);
  const busy = pending || googlePending;

  const capsLockFor = (field: string) => ({
    capsLock: capsLockField === field,
    onCapsLock: (on: boolean) =>
      setCapsLockField((current) => (on ? field : current === field ? null : current)),
  });

  async function signInWithGoogle() {
    if (busy) return;
    setError(null);
    setGooglePending(true);
    try {
      const result = await authClient.signIn.social();
      if (result.error) {
        setError(result.error.status === 429 ? copy.rateLimited : copy.googleFailed);
        setGooglePending(false);
        return;
      }
      // The browser is on its way to Google; remember the choice for next time.
      rememberMethod("google");
    } catch {
      setError(copy.googleFailed);
      setGooglePending(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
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
      rememberMethod("email");
      router.replace("/dashboard");
      router.refresh();
    } catch {
      setError(copy.requestFailed);
      setPending(false);
    }
  }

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
        aria-busy={busy}
        className="flex flex-col gap-4"
      >
        {googleEnabled && (
          <>
            <Button
              type="button"
              variant="outline"
              className={cn(tallButton, "relative gap-2.5")}
              loading={googlePending}
              disabled={!hydrated || busy}
              onClick={() => void signInWithGoogle()}
            >
              <GoogleIcon />
              {signup ? copy.googleSignup : copy.googleContinue}
              {!signup && lastMethod === "google" && (
                <LastUsedBadge className="absolute right-2.5" />
              )}
            </Button>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span aria-hidden="true" className="h-px flex-1 bg-border" />
              <span>{copy.orEmail}</span>
              <span aria-hidden="true" className="h-px flex-1 bg-border" />
            </div>
          </>
        )}
        <fieldset disabled={busy} className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0">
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
            <div className="flex items-center justify-between gap-3">
              <FieldLabel htmlFor="email">{copy.email}</FieldLabel>
              {!signup && googleEnabled && lastMethod === "email" && <LastUsedBadge />}
            </div>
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
          disabled={!hydrated || busy}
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
