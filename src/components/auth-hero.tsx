import type { CSSProperties, ReactNode } from "react";
import { ArrowRight, Check, ListChecks, Minus } from "lucide-react";
import { authCopy as copy } from "@/lib/copy";
import { cn } from "@/lib/utils";

// Everything here is fictional sample data, always shown under an "Example" label.
// Server-rendered and CSS-only: the ring fill and check fade live in globals.css.

const heroSurface = "bg-card dark:bg-popover";

function ExampleChip({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground",
        className,
      )}
    >
      {copy.example}
    </span>
  );
}

function ScoreRing({
  value,
  label,
  size,
  animate = false,
  className,
}: {
  value: number;
  label: string;
  size: "lg" | "sm";
  animate?: boolean;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "auth-ring grid shrink-0 place-items-center rounded-full",
        animate && "auth-ring-fill",
        size === "lg" ? "size-[74px]" : "size-[38px]",
        className,
      )}
      style={{ "--auth-ring-to": value } as CSSProperties}
    >
      <span
        className={cn(
          "grid place-items-center rounded-full font-bold",
          size === "lg"
            ? "size-[60px] bg-background text-[19px]"
            : cn("size-[30px] text-[11px]", heroSurface),
        )}
      >
        {label}
      </span>
    </div>
  );
}

function Avatar({ initials, small = false }: { initials: string; small?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 place-items-center bg-muted font-bold",
        small ? "size-8 rounded-[9px] text-xs" : "size-[42px] rounded-xl text-sm",
      )}
    >
      {initials}
    </span>
  );
}

function ExampleCard({ label, children }: { label: string; children: ReactNode }) {
  return (
    <figure
      aria-label={label}
      className="relative m-0 grid max-w-[460px] grid-cols-[1fr_auto] gap-x-4.5 gap-y-4 rounded-[18px] border bg-background p-5.5 shadow-[0_30px_60px_-30px_rgb(0_0_0/0.25)] dark:shadow-[0_30px_60px_-30px_rgb(0_0_0/0.6)]"
    >
      <ExampleChip className={cn("absolute -top-2.75 left-4.5", heroSurface)} />
      {children}
    </figure>
  );
}

function CardFooter({ start, end }: { start: string; end: string }) {
  return (
    <div className="col-span-full flex justify-between gap-3 border-t pt-3 text-xs text-muted-foreground">
      <span>{start}</span>
      <span>{end}</span>
    </div>
  );
}

function StepRow({
  steps,
  active,
}: {
  steps: { count: string; label: string }[];
  active: number;
}) {
  return (
    <ol className="flex flex-wrap items-center gap-2.5 text-[13px] text-muted-foreground">
      {steps.map((step, index) => (
        <li key={step.label} className="flex items-center gap-2.5">
          {index > 0 && <ArrowRight aria-hidden="true" className="size-3.5 opacity-60" />}
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border bg-background px-3 py-1.5",
              index === active && "border-success/45",
            )}
          >
            <b className={cn("font-semibold", index === active ? "text-success" : "text-foreground")}>
              {step.count}
            </b>
            {step.label}
          </span>
        </li>
      ))}
    </ol>
  );
}

function HeroHead({ title, lead }: { title: string; lead: string }) {
  return (
    <div className="flex flex-col gap-3.5">
      <p className="m-0 max-w-[540px] text-[44px] leading-[1.02] font-bold tracking-[-0.04em] text-balance xl:text-[56px]">
        {title}
      </p>
      <p className="m-0 max-w-[440px] text-[15px] text-muted-foreground">{lead}</p>
    </div>
  );
}

const login = copy.loginHero;
const signup = copy.signupHero;

export function LoginHero() {
  return (
    <>
      <HeroHead title={login.title} lead={login.lead} />
      <ExampleCard label={login.label}>
        <div className="flex min-w-0 items-center gap-3">
          <Avatar initials={login.initials} />
          <div className="min-w-0">
            <b className="block text-[15.5px] font-semibold">{login.name}</b>
            <small className="text-[12.5px] text-muted-foreground">{login.role}</small>
          </div>
        </div>
        <ScoreRing
          className="row-span-2 self-center"
          value={login.score}
          label={`${login.score}%`}
          size="lg"
          animate
        />
        <ul className="m-0 grid list-none gap-2 p-0 text-[13.5px]">
          {login.checks.map((check, index) => (
            <li
              key={check.text}
              className="auth-check flex items-center gap-2.5"
              style={{ "--auth-check-index": index } as CSSProperties}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "grid size-4.5 shrink-0 place-items-center rounded-full",
                  check.met
                    ? "bg-success/20 text-success"
                    : "border-[1.5px] border-dashed border-muted-foreground text-muted-foreground",
                )}
              >
                {check.met ? <Check className="size-3" strokeWidth={3} /> : <Minus className="size-3" />}
              </span>
              {check.text}
            </li>
          ))}
        </ul>
        <CardFooter start={login.rank} end={login.matched} />
      </ExampleCard>
      <StepRow steps={login.steps} active={login.activeStep} />
    </>
  );
}

export function SignupHero() {
  return (
    <>
      <HeroHead title={signup.title} lead={signup.lead} />
      <ExampleCard label={signup.label}>
        <div className="col-span-full flex min-w-0 items-center gap-3">
          <span
            aria-hidden="true"
            className="grid size-[42px] shrink-0 place-items-center rounded-xl bg-muted"
          >
            <ListChecks className="size-5" />
          </span>
          <div className="min-w-0">
            <b className="block text-[15.5px] font-semibold">{signup.heading}</b>
            <small className="text-[12.5px] text-muted-foreground">{signup.detail}</small>
          </div>
        </div>
        <ul className="col-span-full m-0 grid list-none gap-2.5 p-0">
          {signup.candidates.map((candidate) => (
            <li key={candidate.name} className="flex items-center gap-3 text-[13.5px]">
              <Avatar initials={candidate.initials} small />
              <span className="flex-1">
                {candidate.name}
                <small className="block text-xs text-muted-foreground">{candidate.fit}</small>
              </span>
              <em className="rounded-full bg-success/15 px-2 py-0.5 text-xs font-bold text-success not-italic">
                {candidate.score}
              </em>
            </li>
          ))}
        </ul>
        <CardFooter start={signup.shown} end={signup.sorted} />
      </ExampleCard>
      <StepRow steps={signup.steps} active={signup.activeStep} />
    </>
  );
}

function Strip({ ring, children }: { ring: ReactNode; children: ReactNode }) {
  return (
    <div className={cn("flex items-center gap-3 border-b px-5 py-3.5", heroSurface)}>
      {ring}
      <p className="m-0 min-w-0 flex-1 text-[13px] leading-snug text-muted-foreground">{children}</p>
      <ExampleChip />
    </div>
  );
}

export function LoginStrip() {
  return (
    <Strip ring={<ScoreRing value={login.score} label={String(login.score)} size="sm" />}>
      <strong className="font-semibold text-foreground">{login.shortName}</strong> ·{" "}
      {login.scoreLabel.replace("{score}", String(login.score))}
    </Strip>
  );
}

export function SignupStrip() {
  return (
    <Strip ring={<ScoreRing value={100} label={signup.stripCount} size="sm" />}>
      <strong className="font-semibold text-foreground">{signup.heading}</strong> · {signup.strip}
    </Strip>
  );
}
