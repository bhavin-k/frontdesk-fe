"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  Archive, Blocks, BriefcaseBusiness, ClipboardCheck, ClipboardList, ChartColumnIncreasing, Inbox, Files, Home, PhoneCall, Settings, UsersRound,
  type LucideIcon,
} from "lucide-react";
import { DashboardToolbar } from "./dashboard-toolbar";
import { FrontdeskMark } from "./frontdesk-mark";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  useSidebar,
} from "./ui/sidebar";
import { WorkspaceSwitcher } from "./layout/workspace-switcher";
import { SiteHeader } from "./site-header";
import { NavUser } from "./nav-user";
import { BusinessBoundary, useBusiness } from "@/features/dashboard/business-context";
import { MatchNotifications, workspacePath } from "@/features/bulk-intake/workspace";
import { Alert, AlertDescription } from "./ui/alert";

type NavigationItem = { key: string; path: string; Icon: LucideIcon; aliases?: string[]; hr?: boolean };
type NavigationGroup = { name: string; items: NavigationItem[] };

const groups: NavigationGroup[] = [
  {
    name: "hire",
    items: [
      { key: "overview", path: "/dashboard", Icon: Home },
      { key: "openings", path: "/dashboard/openings", Icon: BriefcaseBusiness, aliases: [workspacePath + "/jds"] },
      { key: "review", path: "/dashboard/review", Icon: ClipboardCheck, aliases: [workspacePath + "/matches"], hr: true },
      { key: "pipeline", path: "/dashboard/pipeline", Icon: Blocks },
      { key: "screening", path: "/dashboard/screening", Icon: PhoneCall, aliases: ["/dashboard/pipeline/screening"], hr: true },
    ],
  },
  {
    name: "talent",
    items: [
      { key: "candidates", path: "/dashboard/candidates", Icon: UsersRound, aliases: [workspacePath + "/cvs"], hr: true },
      { key: "bulkMatch", path: workspacePath, Icon: Files, hr: true },
      { key: "archive", path: workspacePath + "/archive", Icon: Archive, hr: true },
    ],
  },
  {
    name: "insights",
    items: [{ key: "analytics", path: "/dashboard/analytics", Icon: ChartColumnIncreasing, hr: true },
      { key: "miscellaneous", path: "/dashboard/miscellaneous", Icon: Inbox, hr: true }],
  },
  {
    name: "setup",
    items: [
      { key: "questions", path: "/dashboard/question-studio", Icon: ClipboardList, hr: true },
      { key: "settings", path: "/dashboard/settings", Icon: Settings, aliases: ["/dashboard/integrations", "/dashboard/email"] },
    ],
  },
];

function activeNavigation(pathname: string) {
  const candidates = groups.flatMap((group) => group.items.flatMap((item) =>
    [item.path, ...(item.aliases ?? [])].map((path) => ({ group, item, path }))));
  return candidates.filter(({ path }) => pathname === path || (path !== "/dashboard" && pathname.startsWith(path + "/")))
    .sort((a, b) => b.path.length - a.path.length)[0] ?? { group: groups[0]!, item: groups[0]!.items[0]! };
}

function Navigation({
  user,
  fakeMode,
}: {
  user: { name: string; email: string };
  fakeMode: boolean;
}) {
  const { t } = useTranslation("dashboard");
  const pathname = usePathname();
  const { isMobile, setOpenMobile } = useSidebar();
  const { business } = useBusiness();
  const canBulkMatch = business !== null && business.role !== "viewer";
  const { item: current } = activeNavigation(pathname);
  return (
    <Sidebar
      className="absolute inset-y-0 h-full"
      collapsible="icon"
      variant="sidebar"
    >
      <SidebarHeader className="gap-3 p-3 pb-2 group-data-[collapsible=icon]:px-0">
        <Link
          href="/dashboard"
          aria-label={t("common:appName")}
          className="flex h-9 items-center gap-2.5 px-2 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
        >
          <FrontdeskMark />
          <span className="text-base font-bold tracking-tight group-data-[collapsible=icon]:hidden">
            {t("common:appName")}
          </span>
        </Link>
        <WorkspaceSwitcher />
      </SidebarHeader>
      <SidebarContent>
        {groups.map(({ name, items }) => (
          <SidebarGroup key={name} className="px-3 group-data-[collapsible=icon]:px-0" aria-label={t(`nav.${name}`)}>
            <SidebarGroupLabel>{t(`nav.${name}`)}</SidebarGroupLabel>
            <SidebarMenu className="gap-1">
              {items.filter((item) => !item.hr || canBulkMatch).map(({ key, path, Icon }) => (
                <SidebarMenuItem key={key}>
                  <SidebarMenuButton
                    render={<Link href={path} />}
                    isActive={current.key === key}
                    aria-current={current.key === key ? "page" : undefined}
                    aria-label={t(`nav.${key}`)}
                    tooltip={t(`nav.${key}`)}
                    onClick={() => { if (isMobile) setOpenMobile(false); }}
                  >
                    <Icon aria-hidden="true" />
                    <span className="group-data-[collapsible=icon]:hidden">{t(`nav.${key}`)}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter className="p-3 group-data-[collapsible=icon]:px-0">
        {fakeMode && (
          <Alert className="border-0 bg-muted p-3 group-data-[collapsible=icon]:hidden">
            <p className="mb-1 text-sm font-semibold">
              {t("design.localMode")}
            </p>
            <AlertDescription className="text-xs leading-5">
              {t("recruitment:localNotice")}
            </AlertDescription>
          </Alert>
        )}
        <NavUser user={user} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

export function DashboardShell({
  user,
  sidebarOpen,
  fakeMode,
  children,
}: {
  user: { name: string; email: string };
  sidebarOpen: boolean;
  fakeMode: boolean;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const pathname = usePathname();
  const scroll = useRef<HTMLElement>(null);
  const { group, item: current } = activeNavigation(pathname);
  useEffect(() => {
    scroll.current?.scrollTo({ top: 0, left: 0 });
  }, [pathname]);
  return (
    <div className="frontdesk-dashboard flex h-svh w-full flex-col overflow-hidden bg-background">
      <a
        href="#dashboard-main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:rounded-xl focus:bg-background focus:p-4"
      >
        {t("accessibility.skipToContent")}
      </a>
      <SidebarProvider
        defaultOpen={sidebarOpen}
        className="relative min-h-0 flex-1 overflow-hidden"
        style={{ "--sidebar-width": "17rem", "--sidebar-width-icon": "3.5rem" } as React.CSSProperties}
      >
        <Navigation user={user} fakeMode={fakeMode} />
        <SidebarInset
          ref={scroll}
          className="@container/content min-h-0 overflow-x-hidden overflow-y-auto overscroll-contain"
        >
          <SiteHeader fixed scrollContainerRef={scroll} />
          <DashboardToolbar
            current={current.key}
            group={group.name}
          />
          <div
            id="dashboard-main-content"
            tabIndex={-1}
            className="mx-auto flex w-full flex-1 flex-col px-4 pt-6 pb-8 after:block after:h-10 after:shrink-0 after:content-[''] md:px-8 md:pt-8 md:after:h-12"
          >
            {pathname === "/dashboard/settings/account" ? (
              children
            ) : (
              <BusinessBoundary><MatchNotifications />{children}</BusinessBoundary>
            )}
          </div>
        </SidebarInset>
      </SidebarProvider>
    </div>
  );
}
