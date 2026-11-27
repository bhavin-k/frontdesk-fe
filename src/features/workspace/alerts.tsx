"use client";

import Link from "next/link";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { PageIntro, ErrorNotice, useResource } from "@/features/dashboard/ui";
import { displayTime } from "@/features/recruitment/api";
import type { Page } from "@/features/recruitment/types";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TableCardSkeleton } from "@/components/loading-skeletons";
import { useWorkspaceAction } from "./hooks";

export function CompanyAlerts() {
  const { t } = useTranslation("alerts");
  const action = useWorkspaceAction();
  const [offset, setOffset] = useState(0);
  const alerts = useResource<
    Page<{
      id: string;
      title: string;
      body: string;
      candidate_id: string;
      read: boolean;
      created_at: string;
    }>
  >(`/alerts?limit=20&offset=${offset}`, { poll: 15000 });
  return (
    <div className="flex flex-col gap-6">
      <PageIntro title={t("alerts")} description={t("alertsDescription")} />
      {alerts.error && <ErrorNotice error={alerts.error} />}
      {action.error && <ErrorNotice error={action.error} />}
      {alerts.isPending ? (
        <TableCardSkeleton />
      ) : alerts.data?.items.length ? (
        alerts.data.items.map((a) => (
          <Card key={a.id}>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <CardTitle>{a.title}</CardTitle>
                <Badge variant={a.read ? "neutral" : "warning"}>
                  {t(a.read ? "read" : "unread")}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <p className="text-sm">{a.body}</p>
              <p className="text-xs text-muted-foreground">
                {displayTime(a.created_at)}
              </p>
              <div className="flex gap-2">
                <Button
                  nativeButton={false}
                  render={
                    <Link href={`/dashboard/candidates/${a.candidate_id}`} />
                  }
                >
                  {t("viewCandidate")}
                </Button>
                {!a.read && (
                  <Button
                    variant="outline"
                    disabled={action.busy}
                    onClick={() =>
                      void action.run(`/alerts/${a.id}/read`, "POST", {})
                    }
                  >
                    {t("markRead")}
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ))
      ) : (
        <p className="text-muted-foreground">{t("noAlerts")}</p>
      )}
      <div className="flex gap-2">
        <Button
          variant="outline"
          disabled={!offset}
          onClick={() => setOffset(offset - 20)}
        >
          {t("previous")}
        </Button>
        <Button
          variant="outline"
          disabled={alerts.data?.items.length !== 20 || offset >= 10000}
          onClick={() => setOffset(offset + 20)}
        >
          {t("next")}
        </Button>
      </div>
    </div>
  );
}
