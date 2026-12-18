"use client";

import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";

const providers = [
  ["gmail", "available"],
  ["outlook", "next"],
  ["teams", "soon"],
  ["googleCalendar", "soon"],
  ["zoom", "soon"],
  ["slack", "soon"],
  ["linkedin", "soon"],
  ["whatsapp", "soon"],
] as const;

export function IntegrationsCatalog() {
  const { t } = useTranslation("dashboard");
  return (
    <ul className="grid gap-3 sm:grid-cols-2" aria-label={t("integrationsCatalog.title")}>
      {providers.map(([key, state]) => (
        <li
          key={key}
          className="flex items-start gap-3 rounded-xl border bg-card p-4"
          data-state={state}
        >
          <span
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-sm font-semibold"
          >
            {t(`integrationsCatalog.${key}.name`).slice(0, 1)}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <h3 className="truncate text-sm font-semibold">{t(`integrationsCatalog.${key}.name`)}</h3>
              <Badge variant={state === "available" ? "default" : "outline"}>
                {t(`integrationsCatalog.${state}`)}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{t(`integrationsCatalog.${key}.description`)}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
