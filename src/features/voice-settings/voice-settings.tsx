"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Info, Pencil } from "lucide-react";
import { useTranslation } from "react-i18next";
import { SectionBlock } from "@/components/section-block";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useBusiness } from "@/features/dashboard/business-context";
import { ErrorNotice, useResource } from "@/features/dashboard/ui";
import { api, recruitmentQueryKey } from "@/features/recruitment/api";
import { cn } from "@/lib/utils";
import { ModelCard, ModelPanel, ModelSelect, StageCard, StagePanel, type ModelStage, type Stage } from "./call-cards";
import { ProviderKeys } from "./provider-keys";
import { SampleButton, Waveform } from "./sample-button";
import { english, englishHindi, providerNames, speaksHindi, type Language, type Provider, type Voice, type VoiceState } from "./types";
import { useVoiceSample } from "./use-voice-sample";
import { useVoiceSummary, VoicePicker } from "./voice-picker";

type Draft = { provider?: Provider; voice?: Voice; languages?: Language[]; listening?: string; thinking?: string };

function LoadingVoices() {
  return <div className="grid gap-3 sm:grid-cols-2" role="status" aria-busy="true">
    {Array.from({ length: 6 }, (_, index) => <Skeleton key={index} className="h-[92px] rounded-2xl" />)}
  </div>;
}

function LanguageChoice({ languages, disabled, onChange }: {
  languages: Language[]; disabled: boolean; onChange: (languages: Language[]) => void;
}) {
  const { t } = useTranslation("voice");
  return <div role="radiogroup" aria-label={t("language.title")} className="grid gap-3 sm:grid-cols-2">
    {([["english", english], ["both", englishHindi]] as const).map(([option, value]) => {
      const selected = speaksHindi(languages) === speaksHindi(value);
      return <label key={option} className={cn(
        "grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 rounded-2xl border bg-card p-4 transition-colors has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50",
        selected ? "border-foreground ring-1 ring-foreground" : !disabled && "hover:border-ring", !disabled && "cursor-pointer")}>
        <input type="radio" name="call-language" className="mt-1 size-4 shrink-0 accent-primary" checked={selected}
          disabled={disabled} onChange={() => onChange(value)} />
        <span className="font-semibold">{t(`language.${option}`)}</span>
        <span className="col-start-2 text-[13px] text-muted-foreground">{t(`language.${option}Hint`)}</span>
      </label>;
    })}
  </div>;
}

export function VoiceSettingsPage() {
  const { t } = useTranslation("voice");
  const { base, userId, business } = useBusiness();
  const queryClient = useQueryClient();
  const summary = useVoiceSummary();
  const settings = useResource<VoiceState>("/voice-settings");
  const [draft, setDraft] = useState<Draft>({});
  const [source, setSource] = useState<Provider>();
  const [browsedModel, setBrowsedModel] = useState<string>();
  const [panel, setPanel] = useState<Stage>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<Error>();
  const sampler = useVoiceSample(base, t("sample.failed"));

  const saved = settings.data;
  const usable = saved?.providers.filter(item => item.status === "included" || item.status === "connected"
    || (item.provider === "sarvam" && item.status === "rejected")).map(item => item.provider) ?? [];
  const wanted = source ?? saved?.provider ?? "sarvam";
  const provider = usable.includes(wanted) ? wanted : "sarvam";
  const voices = useResource<Voice[]>(`/voice-settings/${provider}/voices`, { enabled: Boolean(saved), staleTime: Infinity });
  const editable = business?.role === "admin";

  if (settings.error && !saved) return <ErrorNotice error={settings.error} retry={() => void settings.refetch()} retrying={settings.isFetching} />;
  if (!saved) return <div role="status" aria-busy="true">
    <div className="grid gap-3 lg:grid-cols-3">{[0, 1, 2].map(index => <Skeleton key={index} className="h-48 rounded-2xl" />)}</div>
  </div>;

  const languages = draft.languages ?? saved.languages;
  const current = {
    provider: draft.provider ?? saved.provider,
    id: draft.voice?.id ?? saved.voice,
    name: draft.voice?.name ?? saved.voice_name,
  };
  const details = draft.voice ?? (saved.provider === provider ? voices.data?.find(voice => voice.id === saved.voice) : undefined);
  const needsHindi = speaksHindi(languages);
  const voiceChanged = current.id !== saved.voice || current.provider !== saved.provider;
  const models = { listening: draft.listening ?? saved.listening_model, thinking: draft.thinking ?? saved.thinking_model };
  const modelChanged = { listening: models.listening !== saved.listening_model, thinking: models.thinking !== saved.thinking_model };
  const changed = voiceChanged || modelChanged.listening || modelChanged.thinking || needsHindi !== speaksHindi(saved.languages);
  const mismatch = needsHindi && Boolean(details) && !speaksHindi(details!.languages);
  const playing = (["en-IN", "hi-IN"] as const).some(language =>
    sampler.phase({ provider: current.provider, voice: current.id, language }) === "playing");

  function update(state: VoiceState) {
    queryClient.setQueryData(recruitmentQueryKey(userId, base, "/voice-settings"), state);
  }
  async function save() {
    if (saving || mismatch) return;
    setSaving(true);
    setError(undefined);
    try {
      update(await api<VoiceState>(base + "/voice-settings", {
        method: "PATCH", body: JSON.stringify({ provider: current.provider, voice: current.id, languages,
          listening_model: models.listening, thinking_model: models.thinking }),
      }));
      setDraft({});
    } catch (cause) {
      setError(cause as Error);
    } finally {
      setSaving(false);
    }
  }

  const needsAttention = saved.providers.some(item => item.status === "rejected");
  const close = () => { sampler.stop(); setPanel(undefined); };
  const saveBar = editable && changed && <div role="region" aria-label={t("save.title")} className={cn("space-y-3 bg-popover p-4",
    panel ? "border-t" : "sticky bottom-4 z-20 rounded-2xl border shadow-xl animate-in fade-in slide-in-from-bottom-2 motion-reduce:animate-none")}>
    {error && <ErrorNotice error={error} />}
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0 flex-1 basis-56">
        <p className="font-semibold">{t("save.title")}</p>
        <p role="status" className={cn("text-[13px]", mismatch ? "text-danger" : "text-muted-foreground")}>
          {mismatch ? t("save.mismatch", { name: current.name }) : t("save.hint")}</p>
      </div>
      <div className="flex gap-2">
        <Button variant="ghost" disabled={saving} onClick={() => { setDraft({}); setError(undefined); }}>{t("save.discard")}</Button>
        {mismatch && panel !== "speaking" ? <Button onClick={() => setPanel("speaking")}>{t("save.choose")}</Button>
          : <Button disabled={mismatch} loading={saving} loadingLabel={t("save.saving")} onClick={() => void save()}>{t("save.action")}</Button>}
      </div>
    </div>
  </div>;
  const unsaved = <Badge variant="warning" className="bg-card dark:bg-warning-soft">{t("current.unsaved")}</Badge>;
  const voiceModels = [...new Set(voices.data?.map(voice => voice.model))];
  // Each model has its own voices, so this only narrows the list until a voice is picked.
  const voiceModel = [browsedModel, details?.model].find(model => model && voiceModels.includes(model)) ?? voiceModels[0];
  const modelCard = (stage: ModelStage) => <ModelCard stage={stage} languages={languages} editable={editable}
    badge={modelChanged[stage] && <Badge variant="warning">{t("current.unsaved")}</Badge>} onOpen={() => setPanel(stage)} />;
  const modelPanel = (stage: ModelStage) => <ModelPanel stage={stage} open={panel === stage} onClose={close} languages={languages}
    models={stage === "listening" ? saved.listening_models : saved.thinking_models} value={models[stage]}
    disabled={!editable || saving} footer={saveBar} onChange={model => setDraft({ ...draft, [stage]: model })} />;
  const sampleError = sampler.error && <ErrorNotice error={new Error(sampler.error)} />;

  return <div className="flex flex-col gap-10">
    <SectionBlock title={t("title")} description={t("description")}>
      <div className="grid gap-3 lg:grid-cols-3">
        {modelCard("listening")}
        {modelCard("thinking")}
        <StageCard stage="speaking" title={current.name} onOpen={() => setPanel("speaking")}
          about={details ? summary(details) : providerNames[current.provider]}
          className="border-primary bg-primary text-primary-foreground dark:border-ring dark:bg-muted/50 dark:text-foreground"
          badge={needsAttention ? <Badge variant="danger" className="bg-card dark:bg-danger-soft">{t("keys.status.rejected")}</Badge>
            : voiceChanged ? unsaved
              : <Waveform playing={playing} bars={14} className="h-5" />}
          action={<SampleButton sampler={sampler} provider={current.provider} voice={current.id} name={current.name} language="en-IN"
            className="size-12 bg-primary-foreground text-primary dark:bg-primary dark:text-primary-foreground" />}
          footer={<span className="flex items-center gap-1.5 font-medium">{editable && <Pencil size={13} aria-hidden />}
            {t(editable ? "cards.change" : "cards.browse")}</span>} />
      </div>
      {!editable && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Info size={16} className="shrink-0" aria-hidden /> {t("readOnly")}</p>}
      {!panel && sampleError}
    </SectionBlock>

    <SectionBlock title={t("language.title")} description={t("language.description")}>
      <LanguageChoice languages={languages} disabled={!editable || saving} onChange={next => setDraft({ ...draft, languages: next })} />
    </SectionBlock>

    {!panel && saveBar}

    {modelPanel("listening")}
    {modelPanel("thinking")}
    <StagePanel stage="speaking" open={panel === "speaking"} onClose={close} footer={saveBar}>
      {sampleError}
      {usable.length > 1 && <div role="group" aria-label={t("picker.source")} className="flex flex-wrap gap-2">
        {usable.map(item => <Button key={item} size="sm" variant={item === provider ? "default" : "outline"} aria-pressed={item === provider}
          onClick={() => setSource(item)}>{providerNames[item]}</Button>)}
      </div>}
      {voiceModel && <ModelSelect label={t("panel.voiceModel", { provider: providerNames[provider] })} models={voiceModels} value={voiceModel}
        onChange={setBrowsedModel} hint={voiceModels.length > 1 ? t("panel.voiceModelHint") : undefined} />}
      {voices.isPending && <LoadingVoices />}
      {voices.error && <ErrorNotice error={voices.error} retry={() => void voices.refetch()} retrying={voices.isFetching} />}
      {voices.data && <VoicePicker key={`${provider}:${voiceModel}`} voices={voices.data.filter(voice => voice.model === voiceModel)} provider={provider} needsHindi={needsHindi}
        selected={current.provider === provider ? current.id : undefined} disabled={!editable || saving} sampler={sampler}
        onSelect={voice => setDraft({ ...draft, voice, provider })} />}
      <ProviderKeys base={base} state={saved} editable={editable} onChange={state => { update(state); setDraft({}); }} />
    </StagePanel>
  </div>;
}
