"use client";

import { useState } from "react";
import { Check, Volume2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { cn } from "@/lib/utils";
import { SampleButton, Waveform } from "./sample-button";
import { speaksHindi, type Provider, type Voice } from "./types";
import type { VoiceSampler } from "./use-voice-sample";

type Gender = "all" | "female" | "male";

/** Describe a voice the way HR would: who it sounds like and how. */
export function useVoiceSummary() {
  const { t } = useTranslation("voice");
  return (voice: Pick<Voice, "gender" | "style">) =>
    [voice.gender && t(`gender.${voice.gender}`), voice.style && t(`styles.${voice.style}`)]
      .filter(Boolean).join(" · ");
}

function VoiceCard({ voice, provider, selected, disabled, sampler, onSelect }: {
  voice: Voice; provider: Provider; selected: boolean; disabled: boolean;
  sampler: VoiceSampler; onSelect: () => void;
}) {
  const { t } = useTranslation("voice");
  const summary = useVoiceSummary()(voice);
  const id = `voice-${voice.id}`;
  const hindi = speaksHindi(voice.languages);
  const playing = voice.languages.some(language =>
    sampler.phase({ provider, voice: voice.id, language }) === "playing");
  const hindiPhase = sampler.phase({ provider, voice: voice.id, language: "hi-IN" });
  return <div className={cn(
    "relative flex items-center gap-3.5 rounded-2xl border bg-card p-4 transition-colors has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50",
    selected ? "border-foreground ring-1 ring-foreground" : !disabled && "hover:border-ring")}>
    <input type="radio" name="call-voice" id={id} checked={selected} disabled={disabled}
      onChange={onSelect} className="sr-only" aria-describedby={`${id}-about`} />
    {/* The label covers the card, so a click anywhere but a sample button selects the voice. */}
    <label htmlFor={id} className={cn("absolute inset-0 rounded-2xl", !disabled && "cursor-pointer")}>
      <span className="sr-only">{voice.name}</span>
    </label>
    <SampleButton sampler={sampler} provider={provider} voice={voice.id} name={voice.name}
      language="en-IN" className="relative z-10" />
    <div className="pointer-events-none min-w-0 flex-1">
      <p aria-hidden className="flex h-5 items-center gap-2 font-semibold">
        <span className="truncate">{voice.name}</span>
        {playing && <Waveform playing bars={6} className="h-4" />}
      </p>
      <div id={`${id}-about`} className="mt-0.5 text-[13px] text-muted-foreground">
        {summary && <p>{summary}</p>}
        <p>{t(hindi ? "speaks.both" : "speaks.english")}</p>
      </div>
    </div>
    <div className="flex flex-col items-end gap-2 self-stretch">
      <span className="flex h-6 items-center">
        {selected && <span className="flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground"><Check size={13} strokeWidth={3} aria-hidden /></span>}
      </span>
      {hindi && <Button size="xs" variant="ghost" className="relative z-10 mt-auto -mr-2 text-muted-foreground"
        aria-label={t(hindiPhase ? "sample.stop" : "sample.play", { name: voice.name, language: t("languages.hi-IN") })}
        loading={hindiPhase === "loading"}
        onClick={() => void sampler.toggle({ provider, voice: voice.id, language: "hi-IN" })}>
        <Volume2 /> {t("languages.hi-IN")}
      </Button>}
    </div>
  </div>;
}

export function VoicePicker({ voices, provider, selected, needsHindi, disabled, sampler, onSelect }: {
  voices: Voice[]; provider: Provider; selected?: string; needsHindi: boolean; disabled: boolean;
  sampler: VoiceSampler; onSelect: (voice: Voice) => void;
}) {
  const { t } = useTranslation("voice");
  const [gender, setGender] = useState<Gender>("all");
  const [style, setStyle] = useState("all");
  const [showAll, setShowAll] = useState(false);
  const suitable = voices.filter(voice => !needsHindi || speaksHindi(voice.languages));
  const styles = [...new Set(suitable.flatMap(voice => voice.style ?? []))].sort();
  // A style can disappear when the call language changes; treat it as no filter.
  const activeStyle = styles.includes(style) ? style : "all";
  const matching = suitable.filter(voice =>
    (gender === "all" || voice.gender === gender) && (activeStyle === "all" || voice.style === activeStyle));
  const recommended = matching.filter(voice => voice.recommended);
  const shortlist = !showAll && activeStyle === "all" && recommended.length > 0;
  const visible = shortlist ? recommended : matching;
  const hidden = matching.length - recommended.length;
  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div role="group" aria-label={t("picker.gender")} className="flex rounded-[12px] border bg-card p-1">
        {(["all", "female", "male"] as const).map(option => <button key={option} type="button"
          aria-pressed={gender === option} onClick={() => setGender(option)}
          className={cn("cursor-pointer rounded-lg px-4 py-1.5 text-sm font-medium outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
            gender === option ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
          {t(`gender.${option}`)}
        </button>)}
      </div>
      {styles.length > 1 && <NativeSelect aria-label={t("picker.style")} value={activeStyle}
        onChange={event => setStyle(event.target.value)}>
        <NativeSelectOption value="all">{t("picker.anyStyle")}</NativeSelectOption>
        {styles.map(option => <NativeSelectOption key={option} value={option}>{t(`styles.${option}`)}</NativeSelectOption>)}
      </NativeSelect>}
    </div>
    {shortlist && <p className="text-sm font-medium text-muted-foreground">{t("picker.recommended")}</p>}
    {visible.length ? <div role="radiogroup" aria-label={t("picker.title")} className="grid gap-3 sm:grid-cols-2">
      {visible.map(voice => <VoiceCard key={voice.id} voice={voice} provider={provider} selected={voice.id === selected}
        disabled={disabled} sampler={sampler} onSelect={() => onSelect(voice)} />)}
    </div> : <p role="status" className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">{t("picker.empty")}</p>}
    {activeStyle === "all" && recommended.length > 0 && hidden > 0 && <Button variant="outline" className="w-full" aria-expanded={showAll}
      onClick={() => setShowAll(!showAll)}>
      {showAll ? t("picker.showRecommended") : t("picker.showAll", { total: matching.length })}
    </Button>}
  </div>;
}
