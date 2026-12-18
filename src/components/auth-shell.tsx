import type { ReactNode } from "react";
import Link from "next/link";
import { BriefcaseBusiness } from "lucide-react";
import { authCopy as copy } from "@/lib/copy";

export function Brand() {
  return (
    <Link className="flex w-fit items-center gap-2 text-sm font-medium" href="/">
      <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
        <BriefcaseBusiness className="size-5" />
      </span>
      <span>{copy.brand}</span>
    </Link>
  );
}

/** Centred single-column page for the short account steps (forgot, reset, verify, invite). */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col bg-background text-foreground">
      <main className="flex flex-1 flex-col items-center px-6 py-12">
        <div className="my-auto flex w-full max-w-sm flex-col items-center">
          <Brand />
          <div className="mt-10 w-full">{children}</div>
        </div>
      </main>
      <footer className="px-6 pb-10 text-center text-xs text-muted-foreground">
        {copy.introDescription}
      </footer>
    </div>
  );
}

/**
 * Sign-in and sign-up page: an example hero beside the form from 900px up,
 * and a one-line example strip above the form on narrower screens.
 * Server-rendered markup only; the form brings the page's only client code.
 */
export function AuthSplitShell({
  hero,
  strip,
  children,
}: {
  hero: ReactNode;
  strip: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="min-h-svh bg-background text-foreground min-[900px]:grid min-[900px]:grid-cols-[1.12fr_1fr]">
      <aside className="hidden flex-col justify-between gap-10 border-r bg-card px-10 py-12 min-[900px]:flex xl:px-15 dark:bg-popover">
        <Brand />
        {hero}
      </aside>
      <div className="flex min-h-svh flex-col">
        <div className="min-[900px]:hidden">{strip}</div>
        <main className="flex flex-1 flex-col items-center px-5.5 pt-7 pb-8 md:justify-center md:py-12 min-[900px]:p-12">
          <div className="flex w-full max-w-[400px] flex-col gap-7.5">
            <div className="min-[900px]:hidden">
              <Brand />
            </div>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
