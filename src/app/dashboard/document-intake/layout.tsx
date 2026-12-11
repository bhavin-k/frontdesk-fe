import type { ReactNode } from "react";
import { Workspace } from "@/features/bulk-intake/workspace";

export default function Layout({ children }: { children: ReactNode }) {
  return <Workspace>{children}</Workspace>;
}
