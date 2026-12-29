"use client";

import { Notifications } from "@/features/ats/notifications";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { ChevronRight, Search } from "lucide-react";
import { usePhase2Summary } from "@/features/bulk-intake/workspace";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { SidebarTrigger } from "./ui/sidebar";

export function DashboardToolbar({ current, group }: { current: string; group: string }) {
  const { t } = useTranslation("dashboard");
  const router = useRouter();
  const summary = usePhase2Summary();
  return <header className="sticky top-0 z-40 hidden h-[72px] shrink-0 items-center justify-between gap-4 border-b bg-background px-4 md:flex lg:px-8">
    <div className="flex min-w-0 items-center gap-3">
      <SidebarTrigger className="shrink-0" size="icon-sm" type="button" variant="outline" />
      <nav aria-label={t("design.breadcrumb")} className="flex min-w-0 items-center gap-3 text-sm">
        <span className="text-muted-foreground">{t(`nav.${group}`)}</span>
        <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
        <span className="truncate font-semibold">{current === "uploads" ? "Bulk Match" : t(`nav.${current}`)}</span>
      </nav>
    </div>
    <div className="flex items-center gap-3">
      <form className="hidden items-center gap-2 lg:flex" onSubmit={(event) => {
        event.preventDefault();
        const search = String(new FormData(event.currentTarget).get("q") ?? "").trim();
        if (search) router.push("/dashboard/pipeline?q=" + encodeURIComponent(search));
      }}>
        <Input name="q" aria-label="Search applicants or openings" placeholder="Search applicants" maxLength={150} />
        <Button type="submit" variant="outline" size="icon" aria-label="Search"><Search size={16} /></Button>
      </form>
      <Notifications />
      {summary.data && <Button variant="outline" render={<Link href="/dashboard/review" />}>
        {t("design.toReview", { count: summary.data.ready_for_hr })}
      </Button>}
    </div>
  </header>;
}
