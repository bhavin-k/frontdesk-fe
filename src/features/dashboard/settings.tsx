"use client";

import Link from "next/link";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { api } from "@/features/recruitment/api";
import type { Member, MemberInvite, Retention } from "@/features/recruitment/types";
import { useBusiness } from "./business-context";
import { useResource, ErrorNotice } from "./ui";
import { SectionBlock } from "@/components/section-block";
import { ConfirmActionDialog } from "@/components/confirm-action-dialog";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Field,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import {
  Table,
  TableHeader,
  TableHead,
  TableRow,
  TableBody,
  TableCell,
  TableCard,
} from "@/components/ui/table";
import { TableCardSkeleton } from "@/components/loading-skeletons";
import { useTheme } from "@/components/theme-provider";
import { MemberRoleSelect } from "@/features/workspace/member-role";
import { useAppearancePreference } from "@/components/appearance-provider";

type ScreeningHours = { days: number[]; start: number; end: number };
// The position is the day number the API uses.
const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function timeLabel(minutes: number) {
  const hour = Math.floor(minutes / 60);
  return `${hour % 12 || 12}:${minutes % 60 ? "30" : "00"} ${hour % 24 < 12 ? "AM" : "PM"}`;
}

function ScreeningHoursCard() {
  const { base, business } = useBusiness();
  const hours = useResource<ScreeningHours>("/screening-hours");
  const [draft, setDraft] = useState<ScreeningHours>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<Error>();
  const value = draft ?? hours.data;
  const editable = business?.role === "admin";
  const invalid = Boolean(value && (value.start >= value.end || !value.days.length));
  async function save() {
    if (!draft || invalid || saving) return;
    setSaving(true);
    setError(undefined);
    try {
      await api(base + "/screening-hours", { method: "PATCH", body: JSON.stringify(draft) });
      await hours.refetch();
      setDraft(undefined);
    } catch (cause) {
      setError(cause as Error);
    } finally {
      setSaving(false);
    }
  }
  return <Card className="mt-5">
    <CardHeader>
      <CardTitle>Screening days and hours</CardTitle>
      <CardDescription>When candidates can book a call · India Standard Time (IST) · 30-minute calls</CardDescription>
    </CardHeader>
    <CardContent className="space-y-4">
      {(error || hours.error) && <ErrorNotice error={(error || hours.error)!} />}
      {value && <>
        <fieldset disabled={!editable || saving}>
          <legend className="mb-2 text-sm font-medium">Days</legend>
          <div className="flex flex-wrap gap-2">
            {weekdays.map((name, day) => {
              const selected = value.days.includes(day);
              return <Button key={name} type="button" size="sm" variant={selected ? "default" : "outline"}
                aria-label={name} aria-pressed={selected}
                onClick={() => setDraft({ ...value, days: selected ? value.days.filter(item => item !== day) : [...value.days, day].sort() })}>
                {name.slice(0, 3)}
              </Button>;
            })}
          </div>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          {(["start", "end"] as const).map(field => <Field key={field}>
            <FieldLabel htmlFor={"screening-"+field}>{field === "start" ? "First call starts" : "Last call ends"}</FieldLabel>
            <NativeSelect id={"screening-"+field} value={value[field]} disabled={!editable || saving}
              onChange={event => setDraft({...value, [field]:Number(event.target.value)})}>
              {Array.from({length:48},(_,index)=> (index + (field === "end" ? 1 : 0))*30).map(minutes =>
                <NativeSelectOption key={minutes} value={minutes}>
                  {minutes === 1440 ? "Midnight (end of day)" : timeLabel(minutes)}
                </NativeSelectOption>)}
            </NativeSelect>
          </Field>)}
        </div>
        {invalid ? <p role="alert" className="text-sm text-destructive">{value.days.length ? "Choose an end time after the start time." : "Choose at least one day."}</p> :
          <p className="text-sm text-muted-foreground">Last available start time is {timeLabel(value.end - 30)} IST. Existing bookings keep their confirmed times.</p>}
        {editable && <Button disabled={!draft || saving || invalid} onClick={() => void save()}>
          {saving ? "Saving…" : "Save days and hours"}
        </Button>}
      </>}
    </CardContent>
  </Card>;
}

export function BusinessSettingsPage() {
  const { t } = useTranslation("dashboard");
  const { business } = useBusiness();
  return (
    <SectionBlock
      title={t("settings.business")}
      description={t("settings.businessDescription")}
    >
      <Card>
        <CardContent className="pt-6">
          <dl className="grid gap-x-8 gap-y-4 text-sm sm:grid-cols-[12rem_1fr]">
            <dt className="text-muted-foreground">
              {t("settings.businessName")}
            </dt>
            <dd>{business?.name}</dd>
            <dt className="text-muted-foreground">{t("settings.timezone")}</dt>
            <dd>India Standard Time · Asia/Kolkata</dd>
            <dt className="text-muted-foreground">{t("settings.role")}</dt>
            <dd>{business ? t("workspace:roles." + business.role) : "—"}</dd>
          </dl>
          <p className="mt-6 text-sm text-muted-foreground">
            {t("settings.noEdit")}
          </p>
        </CardContent>
      </Card>
      <ScreeningHoursCard />
    </SectionBlock>
  );
}

const inviteBadge = { pending: "warning", expired: "danger", joined: "success", cancelled: "neutral" } as const;
const shortDate = (value: string) =>
  new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

export function TeamSettingsPage() {
  const { t } = useTranslation("dashboard");
  const { base, business, userId } = useBusiness();
  const isAdmin = business?.role === "admin";
  const query = useQueryClient();
  const retention = useResource<Retention>("/retention-settings");
  const members = useResource<Member[]>("/members");
  const invites = useResource<MemberInvite[]>("/member-invites", { enabled: isAdmin });
  const [remove, setRemove] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  async function changeInvites(path: string, init: RequestInit) {
    setBusy(true);
    setError(null);
    try {
      await api(`${base}/member-invites${path}`, init);
      return true;
    } catch (cause) {
      setError(cause as Error);
      return false;
    } finally {
      // An invite is kept even when its email fails, so the list always reloads.
      await invites.refetch();
      setBusy(false);
    }
  }
  const sendInvite = (email: string, role: string) =>
    changeInvites("", { method: "POST", body: JSON.stringify({ email, role }) });
  async function invite(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    if (await sendInvite(String(data.get("email")), String(data.get("role")))) form.reset();
  }
  async function confirmRemove() {
    setBusy(true);
    setError(null);
    try {
      await api(`${base}/members/${remove}`, { method: "DELETE" });
      await query.invalidateQueries({ queryKey: ["recruitment"] });
      toast.success(t("settings.saved"));
    } catch (cause) {
      setError(cause as Error);
      throw cause;
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-[20px] border bg-card p-6">
        <h2 className="text-xl font-semibold">{t("settings.team")}</h2>
        <p className="mt-1 mb-5 text-sm text-muted-foreground">
          {t("settings.teamDescription")}
        </p>
        {(error || members.error) && (
          <ErrorNotice error={(error || members.error)!} />
        )}
        {isAdmin && <Card className="mb-5 border-0 bg-muted/40">
          <CardHeader>
            <CardTitle>{t("settings.invite")}</CardTitle>
            <CardDescription>{t("settings.inviteHint")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <form onSubmit={invite}>
              <FieldGroup className="gap-3 sm:flex-row sm:items-end">
                <Field className="flex-1">
                  <FieldLabel htmlFor="invite-email">{t("settings.inviteEmail")}</FieldLabel>
                  <Input id="invite-email" name="email" type="email" required maxLength={320} disabled={busy} />
                </Field>
                <Field className="sm:w-44">
                  <FieldLabel htmlFor="invite-role">{t("settings.role")}</FieldLabel>
                  <NativeSelect id="invite-role" name="role" defaultValue="recruiter" disabled={busy}>
                    {["recruiter", "admin"].map((role) => (
                      <NativeSelectOption key={role} value={role}>{t("workspace:roles." + role)}</NativeSelectOption>
                    ))}
                  </NativeSelect>
                </Field>
                <Button className="w-fit" type="submit" loading={busy}>
                  <Plus data-icon="inline-start" />
                  {t("settings.sendInvite")}
                </Button>
              </FieldGroup>
            </form>
            {invites.error && <ErrorNotice error={invites.error} />}
            {!!invites.data?.length && <div>
              <h3 className="text-sm font-medium">{t("settings.sentInvites")}</h3>
              <ul className="divide-y">{invites.data.map((item) => (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0 space-y-1">
                    <p className="flex flex-wrap items-center gap-2 font-medium">
                      <span className="break-all">{item.email}</span>
                      <Badge variant={inviteBadge[item.status]}>{t("settings.inviteStatus." + item.status)}</Badge>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {t("workspace:roles." + item.role)} · {t("settings.inviteSent", { date: shortDate(item.sent_at) })}
                      {item.status === "pending" && " · " + t("settings.inviteExpires", { date: shortDate(item.expires_at) })}
                    </p>
                  </div>
                  {item.status !== "joined" && <div className="flex gap-2">
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => void sendInvite(item.email, item.role)}>{t("settings.resendInvite")}</Button>
                    {item.status === "pending" && <Button size="sm" variant="ghost" disabled={busy}
                      onClick={() => void changeInvites("/" + item.id, { method: "DELETE" })}>{t("settings.cancelInvite")}</Button>}
                  </div>}
                </li>
              ))}</ul>
            </div>}
          </CardContent>
        </Card>}
        {members.isPending ? (
          <TableCardSkeleton columns={3} />
        ) : (
          <TableCard className="border-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("settings.member")}</TableHead>
                  <TableHead>{t("settings.role")}</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {members.data?.map((member) => (
                  <TableRow key={member.user_id}>
                    <TableCell>
                      <div className="font-medium">
                        {member.name || member.email || member.user_id}
                        {member.user_id === userId && <span className="ml-2 font-normal text-muted-foreground">{t("settings.you")}</span>}
                      </div>
                      {member.name && member.email && <div className="break-all text-xs text-muted-foreground">{member.email}</div>}
                    </TableCell>
                    <TableCell>
                      <MemberRoleSelect member={member} />
                    </TableCell>
                    <TableCell className="text-right">
                      {isAdmin && <Button
                        size="sm"
                        variant="outline"
                        disabled={busy || members.data.length <= 1}
                        onClick={() => setRemove(member.user_id)}
                      >
                        {t("settings.remove")}
                      </Button>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableCard>
        )}
      </section>
      {retention.error && <ErrorNotice error={retention.error} />}
      {retention.data && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <CardTitle>{t("design.retentionGlance")}</CardTitle>
              <Link
                href="/dashboard/settings/retention"
                className="text-sm font-medium underline"
              >
                {t("design.editPeriods")}
              </Link>
            </div>
          </CardHeader>
          <CardContent className="grid gap-5 sm:grid-cols-2">
            <div className="p-3">
              <p className="mb-2 text-sm font-medium">
                {t("settings.rejectedDays")}
              </p>
              <p className="text-2xl font-semibold">
                {t("design.days", {
                  count: retention.data.rejected_retention_days,
                })}
              </p>
            </div>
            <div className="rounded-xl bg-muted/40 p-3">
              <p className="mb-2 text-sm font-medium">
                {t("settings.otherDays")}
              </p>
              <p className="text-2xl font-semibold">
                {t("design.days", {
                  count: retention.data.other_candidate_retention_days,
                })}
              </p>
            </div>
          </CardContent>
        </Card>
      )}
      <ConfirmActionDialog
        open={!!remove}
        onOpenChange={(open) => {
          if (!open) setRemove(null);
        }}
        title={t("settings.removeTitle")}
        description={t("settings.removeDescription")}
        confirmLabel={t("settings.remove")}
        cancelLabel={t("common:actions.cancel")}
        confirmVariant="destructive"
        pending={busy}
        onConfirm={confirmRemove}
      />
    </div>
  );
}

function RetentionForm({ value }: { value: Retention }) {
  const { t } = useTranslation("dashboard");
  const { base } = useBusiness();
  const query = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError(null);
    try {
      await api(`${base}/retention-settings`, {
        method: "PATCH",
        body: JSON.stringify({
          rejected_retention_days: Number(form.get("rejected")),
          other_candidate_retention_days: Number(form.get("other")),
        }),
      });
      await query.invalidateQueries({ queryKey: ["recruitment"] });
      toast.success(t("settings.saved"));
    } catch (cause) {
      setError(cause as Error);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit}>
      <fieldset disabled={busy}>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="rejected-days">
              {t("settings.rejectedDays")}
            </FieldLabel>
            <Input
              id="rejected-days"
              name="rejected"
              type="number"
              min={1}
              max={3650}
              required
              defaultValue={value.rejected_retention_days}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="other-days">
              {t("settings.otherDays")}
            </FieldLabel>
            <Input
              id="other-days"
              name="other"
              type="number"
              min={1}
              max={3650}
              required
              defaultValue={value.other_candidate_retention_days}
            />
          </Field>
          {error && <ErrorNotice error={error} />}
          <Button type="submit" loading={busy}>
            {t("settings.save")}
          </Button>
        </FieldGroup>
      </fieldset>
    </form>
  );
}

export function RetentionSettingsPage() {
  const { t } = useTranslation("dashboard");
  const retention = useResource<Retention>("/retention-settings");
  return (
    <SectionBlock
      title={t("settings.retention")}
      description={t("settings.retentionDescription")}
    >
      {retention.error && <ErrorNotice error={retention.error} />}
      {retention.isPending ? (
        <TableCardSkeleton columns={2} />
      ) : (
        retention.data && (
          <Card className="max-w-2xl">
            <CardHeader>
              <CardTitle>{t("settings.retention")}</CardTitle>
              <CardDescription>{t("settings.retentionHint")}</CardDescription>
            </CardHeader>
            <CardContent>
              <RetentionForm
                key={`${retention.data.rejected_retention_days}:${retention.data.other_candidate_retention_days}`}
                value={retention.data}
              />
            </CardContent>
          </Card>
        )
      )}
    </SectionBlock>
  );
}

export function AppearanceSettingsPage() {
  const { t } = useTranslation("dashboard");
  const { theme, setTheme } = useTheme();
  const appearance = useAppearancePreference();
  return (
    <SectionBlock title={t("settings.appearance")}>
      <Card className="max-w-2xl">
        <CardContent className="pt-6">
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="appearance-theme">
                {t("account.appearance")}
              </FieldLabel>
              <NativeSelect
                id="appearance-theme"
                value={theme ?? "system"}
                onChange={(event) => setTheme(event.target.value)}
              >
                {["light", "dark", "system"].map((value) => (
                  <NativeSelectOption key={value} value={value}>
                    {t(`account.${value}`)}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </Field>
            <Field>
              <FieldLabel htmlFor="time-format">
                {t("settings.timeFormat")}
              </FieldLabel>
              <NativeSelect
                id="time-format"
                disabled={!appearance.ready}
                value={appearance.timeFormatPreference}
                onChange={(event) =>
                  appearance.setTimeFormatPreference(
                    event.target.value as "24h" | "ampm",
                  )
                }
              >
                <NativeSelectOption value="ampm">
                  {t("settings.format12")}
                </NativeSelectOption>
                <NativeSelectOption value="24h">
                  {t("settings.format24")}
                </NativeSelectOption>
              </NativeSelect>
            </Field>
          </FieldGroup>
        </CardContent>
      </Card>
    </SectionBlock>
  );
}
