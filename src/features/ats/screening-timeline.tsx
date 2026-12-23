"use client";

import { Bot, UserRound, VolumeX, Wrench } from "lucide-react";
import { useResource } from "@/features/dashboard/ui";
import { cn } from "@/lib/utils";

export type CallEvent = {
  event: string; at: string; node?: string; action?: string; resolution?: string; latency_ms?: number;
  question_position?: number; outcome?: string;
};
export type CallTrace = {
  live?: CallTrace;
  events?: CallEvent[];
  latency_ms?: Record<string, { samples: number; min: number; median: number; max: number }>;
  usage?: { llm?: Record<string, Record<string, number>>; stt_audio_seconds?: Record<string, number>; tts_characters?: Record<string, number> };
  cost?: { subtotal?: number; currency?: string; basis?: string };
};
type Track = { speaker: string; levels: number[]; active_percent: number };
type Waveform = { duration_seconds: number; tracks: Track[]; quiet: boolean[]; quiet_percent: number };

const label = (event: string) => event.replace(/^screening_/, "").replaceAll("_", " ");
function eventLabel(event: CallEvent) {
  if (event.event === "screening_progress_recorded") return `Recorded answer · Q${event.question_position ?? "?"} · ${event.resolution ?? "saved"}`;
  if (event.event === "screening_call_ended") return `Call ended${event.outcome ? ` · ${event.outcome}` : ""}`;
  return event.action ? label(event.action) : label(event.event);
}
export const audioTime = (seconds: number) => {
  const whole = Math.max(0, Math.floor(seconds || 0));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
};

function elapsed(event: CallEvent, answeredAt?: string | null) {
  return answeredAt ? (Date.parse(event.at) - Date.parse(answeredAt)) / 1000 : NaN;
}

export function AudioTimeline({ path, duration, current, trace, answeredAt, onSeek }: {
  path: string; duration: number; current: number; trace?: CallTrace; answeredAt?: string | null;
  onSeek: (seconds: number) => void;
}) {
  const resource = useResource<Waveform>(path + "/waveform", { staleTime: Infinity });
  const waveform = Array.isArray(resource.data?.tracks) ? resource.data : undefined;
  const length = duration || waveform?.duration_seconds || 0;
  const position = length ? Math.min(current / length * 100, 100) : 0;
  const events = (trace?.events ?? []).filter(event => ["screening_flow_tool_called", "screening_progress_recorded", "screening_call_ended"].includes(event.event));
  const tracks = waveform?.tracks ?? [];
  return <div className="space-y-1.5 rounded-lg border bg-background p-3">
    {resource.isPending && <div role="status" className="h-16 animate-pulse rounded-md bg-muted" aria-label="Loading audio waveform" />}
    {resource.error && <p className="text-xs text-muted-foreground">Waveform unavailable. Use the recording slider below.</p>}
    <div className="relative grid grid-cols-[minmax(5rem,8rem)_minmax(0,1fr)] items-center gap-x-3 gap-y-1">
      {tracks.map(track => {
        const candidate = track.speaker === "candidate";
        const Icon = candidate ? UserRound : Bot;
        const max = Math.max(0.04, ...track.levels);
        return <div key={track.speaker} className="contents">
          <div className="flex flex-wrap items-center gap-1 text-xs font-medium"><Icon size={14} className="shrink-0" />
            {track.speaker === "recording" ? "Recording" : candidate ? "Candidate" : "Interviewer"}
            <span className="text-muted-foreground">{track.active_percent}%</span>
          </div>
          <div className="relative flex h-10 min-w-0 items-center gap-px overflow-hidden" aria-hidden="true">
            {track.levels.map((level, index) => <span key={index} className={cn("min-w-0 flex-1 rounded-full",
              candidate ? "bg-sky-500" : "bg-violet-500", index / track.levels.length * 100 > position && "opacity-35")}
              style={{ height: Math.max(2, Math.min(36, level / max * 36)) }} />)}
            <span className="absolute inset-y-0 w-px bg-foreground" style={{ left: position + "%" }} />
          </div>
        </div>;
      })}
      {waveform && <>
        <span className="flex items-center gap-1 text-xs text-muted-foreground"><VolumeX size={14} /> Quiet · {waveform.quiet_percent}%</span>
        <div className="flex h-5 items-center gap-px overflow-hidden" aria-hidden="true">
          {waveform.quiet.map((quiet, index) => <span key={index} className={cn("h-2 min-w-0 flex-1 rounded-[2px]", quiet && "bg-muted-foreground/45")} />)}
        </div>
      </>}
      {length > 0 && <><span className="flex items-center gap-1 text-xs text-muted-foreground"><Wrench size={14} /> Tool calls</span>
        <div className="relative h-6 border-t">
          {!events.length && <span className="absolute inset-y-0 flex items-center text-[10px] text-muted-foreground">No recorded tool calls</span>}
          {events.map((event, index) => {
            const second = elapsed(event, answeredAt);
            if (!Number.isFinite(second) || second < 0 || second > length) return null;
            return <button key={index} type="button" title={`${eventLabel(event)} · ${audioTime(second)}`}
              aria-label={`Seek to ${eventLabel(event)} at ${audioTime(second)}`}
              className={cn("absolute top-1 flex size-4 -translate-x-1/2 items-center justify-center rounded hover:z-10 focus-visible:z-10", event.event === "screening_progress_recorded" ? "bg-emerald-500/40 text-emerald-700 dark:text-emerald-300" : event.event === "screening_call_ended" ? "bg-rose-500/40 text-rose-700 dark:text-rose-300" : "bg-amber-500/20 text-amber-700 hover:bg-amber-500/40 dark:text-amber-300")}
              style={{ left: second / length * 100 + "%" }} onClick={() => onSeek(second)}><Wrench size={10} /></button>;
          })}
        </div></>}
      <span />
      <div className="flex justify-between text-[10px] tabular-nums text-muted-foreground"><span>0:00</span><span>{audioTime(length)}</span></div>
    </div>
  </div>;
}

export function CallActivity({ trace, answeredAt, onSeek }: {
  trace?: CallTrace; answeredAt?: string | null; onSeek?: (seconds: number) => void;
}) {
  const events = (trace?.events ?? []).filter(event => event.event !== "pipecat_metric");
  if (!events.length) return <p className="p-4 text-sm text-muted-foreground">No activity was recorded for this attempt.</p>;
  return <div className="max-h-[37rem] divide-y overflow-y-auto overscroll-contain">
    {events.map((event, index) => {
      const seconds = elapsed(event, answeredAt);
      return <div key={index} className="flex items-start gap-3 px-3 py-2.5 text-sm">
        <button type="button" disabled={!onSeek || !Number.isFinite(seconds) || seconds < 0}
          onClick={() => onSeek?.(seconds)} className="w-14 shrink-0 text-left text-xs tabular-nums text-muted-foreground enabled:hover:underline">{Number.isFinite(seconds) && seconds >= 0 ? audioTime(seconds) : "—"}</button>
        <div className="min-w-0 flex-1"><p className="font-medium capitalize">{label(event.event)}</p>
          <p className="break-words text-xs text-muted-foreground">{[eventLabel(event), event.node].filter(Boolean).join(" · ")}</p></div>
        {event.latency_ms != null && <span className="text-xs tabular-nums text-muted-foreground">{event.latency_ms} ms</span>}
      </div>;
    })}
  </div>;
}

export function CallMetrics({ trace }: { trace?: CallTrace }) {
  const latency = Object.entries(trace?.latency_ms ?? {});
  const models = Object.entries(trace?.usage?.llm ?? {});
  return <div className="max-h-[37rem] space-y-4 overflow-y-auto overscroll-contain p-3 text-sm">
    {trace?.cost?.subtotal != null && <div className="rounded-lg border bg-muted/25 p-3">
      <p className="text-xs text-muted-foreground">Estimated model cost</p>
      <p className="mt-1 text-xl font-semibold">{trace.cost.currency ?? "INR"} {trace.cost.subtotal.toFixed(2)}</p>
      <p className="text-xs text-muted-foreground">{trace.cost.basis}</p>
    </div>}
    {models.length > 0 && <section><h3 className="mb-2 font-medium">Model usage</h3>
      {models.map(([name, usage]) => <div className="flex flex-wrap justify-between gap-2 border-t py-2" key={name}>
        <span>{name}</span><span className="text-muted-foreground">{usage.requests ?? 0} requests · {usage.total_tokens ?? 0} tokens</span>
      </div>)}</section>}
    {latency.length > 0 && <section><h3 className="mb-2 font-medium">Measured latency</h3>
      <div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr>
        {["Operation", "Samples", "Min", "Median", "Max"].map(value => <th key={value} className="p-2 text-muted-foreground">{value}</th>)}</tr></thead>
        <tbody className="divide-y">{latency.map(([name, values]) => <tr key={name}>
          <td className="p-2">{label(name)}</td><td className="p-2">{values.samples}</td>
          <td className="p-2">{values.min} ms</td><td className="p-2">{values.median} ms</td><td className="p-2">{values.max} ms</td>
        </tr>)}</tbody></table></div></section>}
    {!latency.length && !models.length && trace?.cost?.subtotal == null && <p className="text-muted-foreground">No usage or latency metrics were recorded for this attempt.</p>}
  </div>;
}
