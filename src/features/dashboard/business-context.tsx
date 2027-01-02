"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { BriefcaseBusiness, Plus } from "lucide-react";
import { api, tenantPath } from "@/features/recruitment/api";
import type { CompanyInvite, Identity, Membership } from "@/features/recruitment/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldDescription,
} from "@/components/ui/field";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { TableCardSkeleton } from "@/components/loading-skeletons";
import { RefreshFailed } from "@/components/refresh-failed";

type BusinessContext = {
  memberships: Membership[];
  invites: CompanyInvite[];
  business: Membership | null;
  base: string | null;
  userId: string;
  pending: boolean;
  fetching: boolean;
  error: Error | null;
  refresh: () => void;
  switchBusiness: (id: string) => void;
  openCreate: () => void;
};
const Context = createContext<BusinessContext | null>(null);

function rememberBusiness(id: string) {
  document.cookie = `recruitment-business=${encodeURIComponent(id)}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
}

function CreateBusiness({ onCreated }: { onCreated: (id: string) => void }) {
  const { t } = useTranslation("dashboard");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const created = await api<{ id: string }>("/tenants", {
        method: "POST",
        body: JSON.stringify({ name: form.get("name") }),
      });
      onCreated(created.id);
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit}>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="business-name">{t("workspace.name")}</FieldLabel>
          <Input
            id="business-name"
            name="name"
            required
            minLength={2}
            maxLength={200}
            disabled={busy}
          />
          <FieldDescription>{t("workspace.nameHint")}</FieldDescription>
        </Field>
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <Button type="submit" disabled={busy} loading={busy}>
          <Plus data-icon="inline-start" />
          {t("workspace.create")}
        </Button>
      </FieldGroup>
    </form>
  );
}

function CompanyInvites() {
  const { t } = useTranslation("dashboard");
  const { invites, switchBusiness } = useBusiness();
  const queryClient = useQueryClient();
  const [joining, setJoining] = useState("");
  const [error, setError] = useState("");
  async function join(id: string) {
    setJoining(id);
    setError("");
    try {
      const { tenant_id } = await api<{ tenant_id: string }>("/member-invites/" + id + "/accept", { method: "POST", body: "{}" });
      // The new company must be listed before it is selected, or the cookie falls back to the old one.
      await queryClient.invalidateQueries({ queryKey: ["identity"] });
      switchBusiness(tenant_id);
    } catch (cause) {
      setError((cause as Error).message);
      await queryClient.invalidateQueries({ queryKey: ["identity"] });
    } finally {
      setJoining("");
    }
  }
  return <>
    {invites.map((invite) => (
      <Card key={invite.id} className="mb-6">
        <CardHeader>
          <CardTitle role="heading" aria-level={2}>{t("invite.title", { company: invite.name })}</CardTitle>
          <CardDescription>{t("invite.description", { role: t("workspace:roles." + invite.role) })}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button loading={joining === invite.id} disabled={Boolean(joining)} onClick={() => void join(invite.id)}>
            {t("invite.join", { company: invite.name })}
          </Button>
        </CardContent>
      </Card>
    ))}
    {error && <Alert variant="destructive" className="mb-6"><AlertDescription>{error}</AlertDescription></Alert>}
  </>;
}

export function BusinessProvider({
  userId,
  initialBusinessId,
  initialIdentity,
  children,
}: {
  userId: string;
  initialBusinessId?: string;
  initialIdentity?: Identity;
  children: ReactNode;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { t } = useTranslation("dashboard");
  const [selected, setSelected] = useState(initialBusinessId ?? "");
  const [creating, setCreating] = useState(false);
  const identity = useQuery({
    queryKey: ["identity", userId],
    queryFn: ({ signal }) => api<Identity>("/me", {}, signal),
    initialData: initialIdentity?.user_id === userId ? initialIdentity : undefined,
    staleTime: 30000,
  });
  const memberships = identity.data?.memberships ?? [];
  const invites = identity.data?.invites ?? [];
  // A stale cookie (left by a removed membership) falls back to the first business instead of the create form.
  const business = memberships.find((item) => item.tenant_id === selected) ?? memberships[0] ?? null;
  // Wait for an in-flight refetch so a business created a moment ago is not overwritten.
  const fallbackBusinessId = business && business.tenant_id !== selected && !identity.isFetching
    ? business.tenant_id : undefined;
  useEffect(() => {
    if (fallbackBusinessId) rememberBusiness(fallbackBusinessId);
  }, [fallbackBusinessId]);
  const switchBusiness = (id: string) => {
    setSelected(id);
    rememberBusiness(id);
    queryClient.removeQueries({
      predicate: (query) => query.queryKey[0] === "recruitment",
    });
    router.push("/dashboard");
    router.refresh();
  };
  return (
    <Context.Provider
      value={{
        memberships,
        invites,
        business,
        base: business ? tenantPath(business.tenant_id) : null,
        userId,
        pending: identity.isPending,
        fetching: identity.isFetching,
        error: identity.error,
        refresh: () => {
          void identity.refetch();
        },
        switchBusiness,
        openCreate: () => setCreating(true),
      }}
    >
      {children}
      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("workspace.createTitle")}</DialogTitle>
            <DialogDescription>
              {t("workspace.createDescription")}
            </DialogDescription>
          </DialogHeader>
          <CreateBusiness
            onCreated={(id) => {
              setSelected(id);
              setCreating(false);
              void queryClient.invalidateQueries({
                queryKey: ["identity", userId],
              });
              switchBusiness(id);
            }}
          />
        </DialogContent>
      </Dialog>
    </Context.Provider>
  );
}

export function useBusiness() {
  const value = useContext(Context);
  if (!value) throw new Error("BusinessProvider is required.");
  return value;
}

export function BusinessBoundary({ children }: { children: ReactNode }) {
  const state = useBusiness();
  const { t } = useTranslation("dashboard");
  const [creating, setCreating] = useState(false);
  if (state.pending) return <TableCardSkeleton />;
  if (state.error && !state.business)
    return (
      <Alert variant="destructive">
        <AlertDescription className="flex flex-col gap-3">
          {state.error.message}
          <Button variant="outline" onClick={state.refresh}>
            {t("common:loading.retry")}
          </Button>
        </AlertDescription>
      </Alert>
    );
  if (!state.business && state.invites.length > 0 && !creating)
    return (
      <div className="mx-auto w-full max-w-xl py-12">
        <CompanyInvites />
        <Button variant="link" className="px-0" onClick={() => setCreating(true)}>{t("invite.createInstead")}</Button>
      </div>
    );
  if (!state.business)
    return (
      <div className="mx-auto w-full max-w-xl py-12">
        <Card>
          <CardHeader>
            <BriefcaseBusiness className="text-muted-foreground" />
            <CardTitle role="heading" aria-level={1}>
              {t("workspace.createTitle")}
            </CardTitle>
            <CardDescription>
              {t("workspace.createDescription")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <CreateBusiness
              onCreated={(id) => {
                state.switchBusiness(id);
                state.refresh();
              }}
            />
          </CardContent>
        </Card>
      </div>
    );
  return (
    <div key={state.business.tenant_id} className="min-w-0">
      <CompanyInvites />
      {state.error && <RefreshFailed retry={state.refresh} retrying={state.fetching} />}
      {children}
    </div>
  );
}
