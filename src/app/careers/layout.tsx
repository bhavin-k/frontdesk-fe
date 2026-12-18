import type { ReactNode } from "react";
import { Providers } from "@/components/providers";

// The public careers board fetches with React Query and uses translations.
export default function CareersLayout({ children }: { children: ReactNode }) {
  return <Providers>{children}</Providers>;
}
