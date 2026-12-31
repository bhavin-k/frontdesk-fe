"use client";
import ErrorPage from "@/components/error-page";
// Replaces the root layout when it fails, so it renders its own document without the app styles.
export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return <html lang="en"><body><ErrorPage error={error} retry={retry} /></body></html>;
}
