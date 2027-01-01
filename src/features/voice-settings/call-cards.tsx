"use client";

import { useId, type ReactNode } from "react";
import { AudioLines, BrainCircuit, ChevronRight, Ear, Pencil, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { providerNames, speaksHindi, type Language } from "./types";

export type Stage = "listening" | "thinking" | "speaking";
export type ModelStage = Exclude<Stage, "speaking">;
const icons: Record<Stage, LucideIcon> = { listening: Ear, thinking: BrainCircuit, speaking: AudioLines };

/** One step of a call. The whole card opens its panel; anything in `action` stays clickable above it. */
export function StageCard({ stage, title, about, footer, action, badge, onOpen, className }: {
  stage: Stage; title: string; about: string; footer: ReactNode; action?: ReactNode; badge?: ReactNode;
  onOpen: () => void; className?: string;
}) {
  const { t } = useTranslation("voice");
  const Icon = icons[stage];
  const label = t(`cards.${stage}.label`);
  return <section aria-label={label} className={cn(
    "group relative flex min-h-48 flex-col rounded-2xl border bg-card p-5 transition-colors hover:border-ring has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50", className)}>
    <button type="button" aria-haspopup="dialog" aria-label={t("cards.open", { label })} onClick={onOpen}
      className="absolute inset-0 cursor-pointer rounded-2xl outline-none" />
    <div className="pointer-events-none flex h-6 items-center gap-2 text-[13px] font-medium">
      <span className="flex items-center gap-2 opacity-75"><Icon size={16} aria-hidden /> {label}</span> <span className="ml-auto">{badge}</span>
    </div>
    <div className="pointer-events-none mt-4 flex items-center gap-4">
      {action && <div className="pointer-events-auto relative z-10">{action}</div>}
      <div className="min-w-0">
        <p className="truncate text-xl font-semibold tracking-tight">{title}</p>
        <p className="mt-0.5 text-[13px] opacity-75">{about}</p>
      </div>
    </div>
    <div className="pointer-events-none mt-auto flex items-center justify-between gap-2 border-t border-current/10 pt-3.5 text-[13px]">
      {footer}
      <ChevronRight size={16} aria-hidden className="shrink-0 transition-transform group-hover:translate-x-0.5 motion-reduce:transform-none" />
    </div>
  </section>;
}

export function ModelCard({ stage, languages, editable, badge, onOpen }: {
  stage: ModelStage; languages: Language[]; editable: boolean; badge?: ReactNode; onOpen: () => void;
}) {
  const { t } = useTranslation("voice");
  return <StageCard stage={stage} onOpen={onOpen} about={t(`cards.${stage}.about`)} badge={badge}
    title={stage === "listening" ? t(speaksHindi(languages) ? "speaks.both" : "speaks.english") : t("cards.thinking.title")}
    footer={<span className="flex items-center gap-1.5 font-medium">{editable && <Pencil size={13} aria-hidden />}
      {t(editable ? "cards.changeModel" : "cards.viewModel")}</span>} />;
}

/** Choose a model; the first one offered is the recommended one. */
export function ModelSelect({ label, models, value, disabled, hint, onChange }: {
  label: string; models: string[]; value: string; disabled?: boolean; hint?: string; onChange: (model: string) => void;
}) {
  const { t } = useTranslation("voice");
  const id = useId();
  return <Field>
    <FieldLabel htmlFor={id}>{label}</FieldLabel>
    <NativeSelect id={id} className="w-full" value={value} disabled={disabled || models.length < 2} onChange={event => onChange(event.target.value)}>
      {models.map((model, index) => <NativeSelectOption key={model} value={model}>
        {index === 0 ? t("panel.recommended", { model }) : model}</NativeSelectOption>)}
    </NativeSelect>
    {hint && <FieldDescription>{hint}</FieldDescription>}
  </Field>;
}

export function StagePanel({ stage, open, onClose, children, footer }: {
  stage: Stage; open: boolean; onClose: () => void; children: ReactNode; footer?: ReactNode;
}) {
  const { t } = useTranslation("voice");
  const Icon = icons[stage];
  return <Sheet open={open} onOpenChange={next => { if (!next) onClose(); }}>
    <SheetContent className={cn("data-[side=right]:w-full", stage === "speaking" ? "data-[side=right]:sm:max-w-2xl" : "data-[side=right]:sm:max-w-md")}>
      <SheetHeader className="border-b pr-14">
        <SheetTitle className="flex items-center gap-2 text-lg font-semibold"><Icon size={18} aria-hidden /> {t(`cards.${stage}.label`)}</SheetTitle>
        <SheetDescription>{t(`panel.${stage}`)}</SheetDescription>
      </SheetHeader>
      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-6">{children}</div>
      {footer}
    </SheetContent>
  </Sheet>;
}

export function ModelPanel({ stage, open, models, value, languages, disabled, footer, onChange, onClose }: {
  stage: ModelStage; open: boolean; models: string[]; value: string; languages: Language[]; disabled: boolean;
  footer?: ReactNode; onChange: (model: string) => void; onClose: () => void;
}) {
  const { t } = useTranslation("voice");
  const rows = [
    [t("panel.provider"), providerNames.sarvam],
    ...(stage === "listening" ? [[t("panel.languages"), t(speaksHindi(languages) ? "speaks.both" : "speaks.english")]] : []),
    [t("panel.cost"), t("panel.included")],
  ];
  return <StagePanel stage={stage} open={open} onClose={onClose} footer={footer}>
    <ModelSelect label={t("panel.model")} models={models} value={value} disabled={disabled} onChange={onChange}
      hint={models.length > 1 ? t("panel.modelHint") : undefined} />
    <dl className="divide-y rounded-xl border">
      {rows.map(([label, text]) => <div key={label} className="flex justify-between gap-4 p-4">
        <dt className="text-muted-foreground">{label}</dt><dd className="min-w-0 text-right font-medium break-words">{text}</dd>
      </div>)}
    </dl>
  </StagePanel>;
}
