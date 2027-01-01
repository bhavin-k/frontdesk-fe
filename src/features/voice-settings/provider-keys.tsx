"use client";

import { useState, type FormEvent } from "react";
import { KeyRound, Lock } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { AlertDialog, AlertDialogClose, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Surface } from "@/components/ui/surface";
import { ErrorNotice } from "@/features/dashboard/ui";
import { api } from "@/features/recruitment/api";
import { providerNames, type Provider, type ProviderStatus, type VoiceState } from "./types";

const tones: Record<ProviderStatus, "success" | "danger" | "neutral"> = {
  included: "success",
  connected: "success",
  rejected: "danger",
  needs_key: "neutral",
  coming_soon: "neutral",
};
const MINIMUM_KEY_LENGTH = 16;

export function ProviderKeys({ base, state, editable, onChange }: {
  base: string | null; state: VoiceState; editable: boolean; onChange: (state: VoiceState) => void;
}) {
  const { t } = useTranslation("voice");
  const [editing, setEditing] = useState<Provider>();
  const [removing, setRemoving] = useState<Provider>();
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error>();
  const attention = state.providers.some(item => item.status === "rejected");

  async function run(request: () => Promise<VoiceState>) {
    if (busy) return;
    setBusy(true);
    setError(undefined);
    try {
      onChange(await request());
      setEditing(undefined);
      setRemoving(undefined);
      setKey("");
    } catch (cause) {
      setError(cause as Error);
    } finally {
      setBusy(false);
    }
  }
  function save(event: FormEvent, provider: Provider) {
    event.preventDefault();
    void run(() => api<VoiceState>(base + "/voice-settings/keys", {
      method: "POST", body: JSON.stringify({ provider, api_key: key.trim() }),
    }));
  }
  function open(provider?: Provider) {
    setEditing(provider);
    setKey("");
    setError(undefined);
  }

  return <Surface>
    <Accordion defaultValue={attention ? ["keys"] : []}>
      <AccordionItem value="keys">
        <AccordionTrigger>
          <span className="flex items-center gap-3">
            <KeyRound size={18} className="shrink-0 text-muted-foreground" aria-hidden />
            <span>
              <span className="block font-semibold">{t("keys.title")}</span>
              <span className="block font-normal text-muted-foreground">{t("keys.description")}</span>
            </span>
          </span>
        </AccordionTrigger>
        <AccordionContent>
          <ul className="divide-y rounded-xl border">
            {state.providers.map(({ provider, status, last_four }) => {
              const name = providerNames[provider];
              const canEdit = editable && state.can_store_keys && status !== "coming_soon";
              return <li key={provider} className="space-y-4 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 font-medium">{name}
                      <Badge variant={tones[status]}>{t(`keys.status.${status}`)}</Badge>
                      {last_four && <span className="font-mono text-xs text-muted-foreground">
                        <span className="sr-only">{t("keys.ending", { digits: last_four })}</span>
                        <span aria-hidden>••••••••{last_four}</span>
                      </span>}
                    </p>
                    <p className="mt-1 text-[13px] text-muted-foreground">{t(`keys.about.${status}`, { name })}</p>
                  </div>
                  {canEdit && editing !== provider && <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => open(provider)}>{t(last_four ? "keys.replace" : "keys.add")}</Button>
                    {last_four && <Button size="sm" variant="ghost" onClick={() => { open(); setRemoving(provider); }}>{t("keys.remove")}</Button>}
                  </div>}
                </div>
                {editing === provider && <form className="space-y-3" onSubmit={event => save(event, provider)}>
                  <Field>
                    <FieldLabel htmlFor={`key-${provider}`}>{t("keys.label", { name })}</FieldLabel>
                    <Input id={`key-${provider}`} type="password" autoComplete="off" spellCheck={false} required
                      minLength={MINIMUM_KEY_LENGTH} value={key} disabled={busy} onChange={event => setKey(event.target.value)} />
                    <FieldDescription className="flex items-center gap-1.5"><Lock size={13} aria-hidden /> {t("keys.safe")}</FieldDescription>
                  </Field>
                  {error && <ErrorNotice error={error} />}
                  <div className="flex gap-2">
                    <Button type="submit" size="sm" loading={busy} loadingLabel={t("keys.checking")}>{t("keys.save")}</Button>
                    <Button size="sm" variant="ghost" disabled={busy} onClick={() => open()}>{t("cancel")}</Button>
                  </div>
                </form>}
              </li>;
            })}
          </ul>
          {editable && !state.can_store_keys && <p className="mt-3 text-[13px] text-muted-foreground">{t("keys.notReady")}</p>}
        </AccordionContent>
      </AccordionItem>
    </Accordion>
    <AlertDialog open={Boolean(removing)} onOpenChange={next => { if (!next && !busy) setRemoving(undefined); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("keys.removeTitle", { name: removing && providerNames[removing] })}</AlertDialogTitle>
          <AlertDialogDescription>{t("keys.removeDescription")}</AlertDialogDescription>
        </AlertDialogHeader>
        {error && <ErrorNotice error={error} />}
        <AlertDialogFooter>
          <AlertDialogClose render={<Button variant="outline" />} disabled={busy}>{t("cancel")}</AlertDialogClose>
          <Button variant="destructive" loading={busy}
            onClick={() => void run(() => api<VoiceState>(`${base}/voice-settings/keys/${removing}`, { method: "DELETE" }))}>{t("keys.remove")}</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </Surface>;
}
