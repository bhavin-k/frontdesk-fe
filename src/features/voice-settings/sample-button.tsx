"use client";

import { LoaderCircle, Play, Square } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import type { Language, Provider } from "./types";
import type { VoiceSampler } from "./use-voice-sample";

const waveHeights = [30, 55, 80, 45, 95, 60, 35, 75, 100, 50, 70, 40, 85, 55, 30, 65, 90, 45, 75, 35, 60, 95, 50, 80, 40, 70, 30, 55];

/** Bars that move only while a sample plays. */
export function Waveform({ playing, bars = waveHeights.length, className }: {
  playing: boolean; bars?: number; className?: string;
}) {
  return <span aria-hidden className={cn("flex items-center gap-[3px]", className)}>
    {waveHeights.slice(0, bars).map((height, index) => <span key={index}
      className={cn("w-[3px] rounded-full bg-current", playing ? "voice-wave-playing" : "opacity-40")}
      style={{ height: `${height}%`, animationDelay: `${(index % 7) * -0.13}s` }} />)}
  </span>;
}

export function SampleButton({ sampler, provider, voice, name, language, size = "default", className }: {
  sampler: VoiceSampler;
  provider: Provider;
  voice: string;
  name: string;
  language: Language;
  size?: "default" | "large";
  className?: string;
}) {
  const { t } = useTranslation("voice");
  const phase = sampler.phase({ provider, voice, language });
  const Icon = phase === "loading" ? LoaderCircle : phase === "playing" ? Square : Play;
  return <button type="button" onClick={() => void sampler.toggle({ provider, voice, language })}
    aria-busy={phase === "loading" || undefined}
    aria-label={t(phase ? "sample.stop" : "sample.play", { name, language: t(`languages.${language}`) })}
    className={cn(
      "flex shrink-0 cursor-pointer items-center justify-center rounded-full bg-primary text-primary-foreground outline-none transition-transform hover:scale-105 focus-visible:ring-[3px] focus-visible:ring-ring motion-reduce:transform-none",
      size === "large" ? "size-16" : "size-11", className)}>
    <Icon fill={phase === "loading" ? "none" : "currentColor"}
      className={cn(size === "large" ? "size-6" : "size-4", phase === "loading" && "animate-spin", !phase && "translate-x-px")} />
  </button>;
}
