"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { REGEXP_ONLY_DIGITS } from "input-otp";
import { authClient } from "@/lib/auth/client";
import { authCopy as copy } from "@/lib/copy";

import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Alert, AlertDescription } from "@/components/ui/alert";

const RESEND_SECONDS = 60;
const CODE_LENGTH = 6;

export function EmailCodeStep({ email, onChangeEmail }: { email: string; onChangeEmail: () => void }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(RESEND_SECONDS);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  async function verify(value: string) {
    if (pending || value.length !== CODE_LENGTH) return;
    setPending(true);
    setError(null);
    setNotice(null);
    try {
      const result = await authClient.verifyCode({ email, code: value });
      if (result.error) {
        setError(result.error.status === 429 ? copy.rateLimited : result.error.code === "CODE_INVALID" ? copy.codeInvalid : copy.requestFailed);
        setCode("");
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

  async function resend() {
    setCooldown(RESEND_SECONDS);
    setError(null);
    setNotice(null);
    try {
      const result = await authClient.resendCode({ email });
      if (result.error) setError(result.error.status === 429 ? copy.rateLimited : copy.requestFailed);
      else setNotice(copy.codeResent);
    } catch {
      setError(copy.requestFailed);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void verify(code);
  }

  return (
    <div className="flex w-full flex-col gap-7">
      <div className="flex flex-col gap-2">
        <h1 className="m-0 text-[28px] leading-tight font-semibold tracking-[-0.03em] min-[900px]:text-[32px]">
          {copy.codeTitle}
        </h1>
        <p className="m-0 text-sm text-muted-foreground">{copy.codeDescription.replace("{email}", email)}</p>
      </div>
      <form onSubmit={submit} aria-busy={pending} className="flex flex-col gap-4">
        <Field className="gap-2">
          <FieldLabel htmlFor="code">{copy.codeLabel}</FieldLabel>
          <InputOTP
            id="code"
            name="code"
            maxLength={CODE_LENGTH}
            pattern={REGEXP_ONLY_DIGITS}
            inputMode="numeric"
            autoComplete="one-time-code"
            value={code}
            onChange={setCode}
            onComplete={(value: string) => void verify(value)}
            disabled={pending}
          >
            <InputOTPGroup>
              {Array.from({ length: CODE_LENGTH }, (_, index) => (
                <InputOTPSlot key={index} index={index} className="size-11 text-base" />
              ))}
            </InputOTPGroup>
          </InputOTP>
        </Field>
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        {notice && <p role="status" className="m-0 text-sm text-muted-foreground">{notice}</p>}
        <Button className="h-11.5 w-full rounded-xl text-[14.5px]" type="submit" loading={pending} disabled={pending || code.length !== CODE_LENGTH}>
          {copy.verifyCode}
        </Button>
      </form>
      <div className="flex items-center justify-between text-sm">
        <Button type="button" variant="link" className="px-0" onClick={() => void resend()} disabled={cooldown > 0}>
          {cooldown > 0 ? copy.resendIn.replace("{seconds}", String(cooldown)) : copy.resendCode}
        </Button>
        <Button type="button" variant="link" className="px-0" onClick={onChangeEmail}>
          {copy.changeEmail}
        </Button>
      </div>
    </div>
  );
}
