"use client";

import Link from "next/link";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  PageIntro,
  ErrorNotice,
  EmptyState,
  useResource,
} from "@/features/dashboard/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Field, FieldLabel, FieldGroup } from "@/components/ui/field";
import { Badge } from "@/components/ui/badge";
import { TableCardSkeleton } from "@/components/loading-skeletons";
import type { Page } from "@/features/recruitment/types";
import { useWorkspaceAction } from "./hooks";
import type { Pool } from "./types";

function PoolMembers({ pool }: { pool: Pool }) {
  const { t } = useTranslation("workspace");
  const [offset, setOffset] = useState(0);
  const rows = useResource<
    Page<{ id: string; name: string | null; email: string | null }>
  >(`/talent-pools/${pool.id}/members?limit=100&offset=${offset}`);
  const action = useWorkspaceAction();
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {pool.name} · {t("members")}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {rows.error && <ErrorNotice error={rows.error} />}
        {action.error && <ErrorNotice error={action.error} />}
        {rows.isPending ? (
          <TableCardSkeleton />
        ) : !rows.data?.items.length ? (
          <p className="text-sm text-muted-foreground">{t("noCandidates")}</p>
        ) : (
          rows.data.items.map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between gap-4 border-b pb-3"
            >
              <Link
                href={`/dashboard/candidates/${c.id}`}
                className="font-medium hover:underline"
              >
                {c.name ?? t("unknown")}
                <span className="block text-xs text-muted-foreground">
                  {c.email}
                </span>
              </Link>
              {action.canWrite && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={action.busy}
                  onClick={() => {
                    void action.run(
                      `/talent-pools/${pool.id}/members/${c.id}`,
                      "DELETE",
                    );
                  }}
                >
                  {t("remove")}
                </Button>
              )}
            </div>
          ))
        )}
        <div className="flex gap-2">
          <Button
            variant="outline"
            disabled={!offset}
            onClick={() => setOffset(offset - 100)}
          >
            {t("previous")}
          </Button>
          <Button
            variant="outline"
            disabled={rows.data?.items.length !== 100 || offset >= 10000}
            onClick={() => setOffset(offset + 100)}
          >
            {t("next")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export function TalentPools() {
  const { t } = useTranslation("workspace");
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState<Pool | null>(null);
  const pools = useResource<Page<Pool>>(
    `/talent-pools?limit=100&offset=${offset}`,
  );
  const action = useWorkspaceAction();
  async function create(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    if (
      await action.run("/talent-pools", "POST", {
        name: data.get("name"),
        description: data.get("description"),
      })
    )
      form.reset();
  }
  return (
    <div className="flex flex-col gap-6">
      <PageIntro title={t("pools")} description={t("poolsDescription")} />
      {action.canWrite && (
        <Card>
          <CardHeader>
            <CardTitle>{t("createPool")}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={create}>
              <fieldset disabled={action.busy}>
                <FieldGroup>
                  <Field>
                    <FieldLabel htmlFor="pool-name">{t("name")}</FieldLabel>
                    <Input
                      id="pool-name"
                      name="name"
                      required
                      maxLength={100}
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="pool-description">
                      {t("description")}
                    </FieldLabel>
                    <Textarea
                      id="pool-description"
                      name="description"
                      maxLength={2000}
                    />
                  </Field>
                  <Button type="submit" loading={action.busy}>
                    {t("createPool")}
                  </Button>
                </FieldGroup>
              </fieldset>
            </form>
          </CardContent>
        </Card>
      )}
      {action.error && <ErrorNotice error={action.error} />}
      {pools.error && <ErrorNotice error={pools.error} />}
      {pools.isPending ? (
        <TableCardSkeleton />
      ) : !pools.data?.items.length ? (
        <EmptyState title={t("noPools")} description={t("poolsDescription")} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {pools.data.items.map((pool) => (
            <Card key={pool.id}>
              <CardHeader>
                <CardTitle>{pool.name}</CardTitle>
                {pool.archived && (
                  <Badge variant="neutral">{t("archived")}</Badge>
                )}
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                  {pool.description}
                </p>
                <p className="text-sm">
                  {t("members")}: {pool.members}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" onClick={() => setSelected(pool)}>
                    {t("members")}
                  </Button>
                  {action.canWrite && (
                    <Button
                      variant="outline"
                      disabled={action.busy}
                      onClick={() => {
                        void action.run(`/talent-pools/${pool.id}`, "PATCH", {
                          name: pool.name,
                          description: pool.description,
                          archived: !pool.archived,
                          expected_revision: pool.revision,
                        });
                      }}
                    >
                      {t(pool.archived ? "restore" : "archive")}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      <div className="flex gap-2">
        <Button
          variant="outline"
          disabled={!offset}
          onClick={() => setOffset(offset - 100)}
        >
          {t("previous")}
        </Button>
        <Button
          variant="outline"
          disabled={pools.data?.items.length !== 100 || offset >= 10000}
          onClick={() => setOffset(offset + 100)}
        >
          {t("next")}
        </Button>
      </div>
      {selected && <PoolMembers key={selected.id} pool={selected} />}
    </div>
  );
}
