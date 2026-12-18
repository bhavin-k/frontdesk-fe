"use client";

import Link from "next/link";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { AudioLines, ArrowUpRight, Bot, Pause, Play, RotateCcw, UserRound, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TableCardSkeleton } from "@/components/loading-skeletons";
import { BackLink, useListControls, withReturn } from "@/features/bulk-intake/list-controls";
import { useBusiness } from "@/features/dashboard/business-context";
import { ErrorNotice, PageIntro, useResource } from "@/features/dashboard/ui";
import { cn } from "@/lib/utils";
import { api } from "@/features/recruitment/api";

type Score = number | string | null;
type Evidence = { attempt_id: string; sequence_no: number; quote?: string };
type Attempt = { id: string; status: string; outcome: string | null; audio_available: boolean };
type Summary = {
  application_id: string; full_name: string | null; title: string; status: string;
  grading_status: string; question_count: number; scored_count: number;
  overall_score: Score; technical_score: Score; general_score: Score; attempts: Attempt[];
  questions: { position: number; prompt_text: string; category: string; score: Score;
    grade_reason: string | null; answer_status: string; evidence: Evidence[] }[];
};
type Word = { index: number; start_ms: number; end_ms: number };
type Turn = { sequence_no: number; speaker: "candidate" | "agent"; turn_text: string;
  interrupted: boolean; playback_words: Word[] | null; approximate_start_ms: number | null };
type Transcript = { turns: Turn[]; audio_available: boolean; timing_status: string };
type Cue = { turn: number; word: number; start: number; end: number };
const resultPath = "/ats/screenings/";
const scoreText = (value: Score) => value === null ? "Pending" : Number(value).toFixed(2) + "%";
const captionTime = (milliseconds: number) => new Date(milliseconds).toISOString().slice(11, 23);
function revealTranscriptTurn(container: HTMLDivElement | null, sequence: number) {
  const turn = container?.querySelector<HTMLElement>(`[data-turn="${sequence}"]`);
  if (!container || !turn) return;
  const viewport = container.getBoundingClientRect();
  const bounds = turn.getBoundingClientRect();
  if (bounds.top < viewport.top || bounds.height > viewport.height) {
    container.scrollTop += bounds.top - viewport.top;
  } else if (bounds.bottom > viewport.bottom) {
    container.scrollTop += bounds.bottom - viewport.bottom;
  }
}

const audioTime = (seconds: number) => {
  const whole = Math.max(0, Math.floor(seconds || 0));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
};
const outcomeLabels: Record<string, string> = {
  completed: "Call completed", pending: "Grading in progress", failed: "Needs review",
  awaiting_rebooking: "Call missed", declined: "Candidate declined",
  needs_recruiter: "Needs recruiter", booked: "Screening scheduled",
};

function captionsUrl(turns: Turn[]): string {
  const captions = turns.flatMap((turn) => {
    const words = turn.playback_words;
    if (!words?.length) return [];
    const speaker = turn.speaker === "candidate" ? "Candidate" : "Interviewer";
    return [{ start: words[0].start_ms, end: words[words.length - 1].end_ms,
      text: speaker + ": " + turn.turn_text.replace(/[\s<>]+/gu, " ").trim() }];
  }).sort((a, b) => a.start - b.start);
  const cues = captions.map(({ start, end, text }) => `${captionTime(start)} --> ${captionTime(end)}\n${text}\n\n`);
  return "data:text/vtt;charset=utf-8," + encodeURIComponent("WEBVTT\n\n" + cues.join(""));
}

export function ScreeningResult({ id }: { id: string }) {
  const controls = useListControls();
  const [target, setTarget] = useState<Evidence>();
  const [chosen, setChosen] = useState<string>();
  const result = useResource<Summary>(resultPath + id, { poll: (data) => data?.grading_status === "pending" });
  const data = result.data;
  const attempt = chosen ?? data?.attempts.find((item) => item.audio_available)?.id ?? data?.attempts[0]?.id;
  return <section className="space-y-5">
    <BackLink fallback="/dashboard/review?view=screenings" label="Back to review" />
    {result.isPending && <TableCardSkeleton />}
    {result.error && <ErrorNotice error={result.error} retry={() => void result.refetch()} />}
    {data && <>
      <PageIntro title={data.full_name ?? "Screening result"} description={data.title}
        actions={<Button variant="outline" render={<Link href={withReturn("/dashboard/pipeline/" + data.application_id, controls.here)} />}>Open application</Button>} />
      <div className="grid gap-3 sm:grid-cols-3">
        {([["Overall score", data.overall_score], ["Technical", data.technical_score], ["General", data.general_score]] as const)
          .map(([label, value]) => <div key={label} className="rounded-xl border bg-card p-4">
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="mt-1 text-xl font-semibold tabular-nums">{scoreText(value)}</p>
          </div>)}
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-[1fr_1.2fr]">
        <section className="space-y-4 rounded-xl border bg-card p-5">
          <div>
            <h2 className="font-semibold">Screening summary</h2>
            <p className="mt-1 text-sm text-muted-foreground">{outcomeLabels[data.status] ?? "Screening in progress"}
              {data.question_count > 0 && ` · ${data.scored_count} of ${data.question_count} questions scored`}</p>
          </div>
          {data.questions.map((question) => <article key={question.position} className="space-y-3 border-t pt-4">
            <div className="flex justify-between gap-3 text-sm">
              <h3 className="font-medium">{question.position}. {question.prompt_text}</h3>
              <strong className="whitespace-nowrap">{question.score !== null ? scoreText(question.score)
                : question.answer_status === "needs_review" ? "Needs review" : "—"}</strong>
            </div>
            {question.grade_reason && <p className="text-sm text-muted-foreground">{question.grade_reason}</p>}
            {!!question.evidence.length && <div className="space-y-1.5"><h4 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Answer excerpts</h4>
              {question.evidence.map((evidence, index) => <button key={evidence.attempt_id + ":" + evidence.sequence_no + ":" + index}
              className="flex w-full items-center gap-2 rounded-lg border bg-muted/20 px-2.5 py-2 text-left text-xs hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring" type="button" onClick={() => {
                setChosen(evidence.attempt_id);
                setTarget({ ...evidence });
              }}><span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-primary/10 font-semibold text-primary">{index + 1}</span>
                <span className="line-clamp-2 flex-1 break-words">{evidence.quote?.slice(0, 160) || `Answer at turn ${evidence.sequence_no}`}</span>
                <ArrowUpRight size={14} className="shrink-0 text-muted-foreground" aria-hidden="true" />
              </button>)}</div>}
          </article>)}
        </section>
        <section className="min-w-0 space-y-4 rounded-xl border bg-card p-5" aria-label="Call transcript">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">Call transcript</h2>
            {data.attempts.length > 1 && <label className="flex items-center gap-2 text-sm">Call attempt
              <select className="rounded-md border bg-background px-2 py-1" value={attempt}
                onChange={(event) => { setChosen(event.target.value); setTarget(undefined); }}>
                {data.attempts.map((item, index) => <option key={item.id} value={item.id}>Attempt {index + 1}</option>)}
              </select>
            </label>}
          </div>
          {attempt ? <Playback key={attempt} id={id} attempt={attempt} target={target?.sequence_no} targetEvent={target} />
            : <p className="text-sm text-muted-foreground">The transcript will appear after the call.</p>}
        </section>
      </div>
    </>}
  </section>;
}

function Playback({ id, attempt, target, targetEvent }: {
  id: string; attempt: string; target?: number; targetEvent?: Evidence;
}) {
  const { base } = useBusiness();
  const path = resultPath + id + "/attempts/" + attempt;
  const query = useResource<Transcript>(path, {
    poll: (data) => data?.timing_status === "queued" || data?.timing_status === "leased",
  });
  const player = useRef<HTMLAudioElement>(null);
  const transcript = useRef<HTMLDivElement>(null);
  const pendingSeek = useRef<number | undefined>(undefined);
  const [active, setActive] = useState<Cue>();
  const [activeTurn, setActiveTurn] = useState<number>();
  const [follow, setFollow] = useState(true);
  const [audioError, setAudioError] = useState(false);
  const [duration, setDuration] = useState(0);
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState<Error>();
  const turns = useMemo(() => (query.data?.turns ?? []).map(turn => {
    const words = turn.playback_words ?? [];
    const first = words[0]?.start_ms ?? turn.approximate_start_ms;
    return { ...turn, start: first == null ? null : Math.max(0, first / 1000), exact: words.length > 0 };
  }), [query.data]);
  const timestamps = useMemo(() => turns.filter(turn => turn.start !== null)
    .map(turn => ({ ...turn, start: turn.start! })).sort((a, b) => a.start - b.start), [turns]);
  const cues = useMemo(() => turns.flatMap((turn) => (turn.playback_words ?? []).map((word) => ({
    turn: turn.sequence_no, word: word.index, start: word.start_ms / 1000, end: word.end_ms / 1000,
  }))).sort((a, b) => a.start - b.start), [turns]);
  const captions = useMemo(() => captionsUrl(query.data?.turns ?? []), [query.data]);
  const hasAudio = Boolean(query.data?.audio_available && base);
  const aligning = query.data?.timing_status === "queued" || query.data?.timing_status === "leased";

  function seek(seconds: number) {
    const audio = player.current;
    if (!audio || !Number.isFinite(seconds)) return;
    if (audio.readyState === 0) { pendingSeek.current = seconds; return; }
    audio.currentTime = Math.max(0, Math.min(seconds, audio.duration || seconds));
    setCurrent(audio.currentTime);
  }

  async function togglePlay() {
    const audio = player.current;
    if (!audio) return;
    if (!audio.paused) { audio.pause(); return; }
    try { await audio.play(); } catch { setAudioError(true); }
  }

  async function retry() {
    if (!base || retrying) return;
    setRetrying(true);
    setRetryError(undefined);
    try {
      await api(base + path + "/align", { method: "POST", body: "{}" });
      await query.refetch();
    } catch (cause) { setRetryError(cause as Error); }
    finally { setRetrying(false); }
  }

  useEffect(() => {
    const audio = player.current;
    if (!audio) return;
    let frame = 0;
    function synchronize() {
      if (!audio) return;
      const time = audio.currentTime;
      const cue = cues.find(item => item.start <= time && time < item.end);
      const turn = cue?.turn ?? timestamps.findLast(item => item.start <= time)?.sequence_no;
      setActive(previous => previous === cue ? previous : cue);
      setActiveTurn(previous => previous === turn ? previous : turn);
    }
    function tick() {
      synchronize();
      if (audio && !audio.paused) frame = requestAnimationFrame(tick);
    }
    function start() { cancelAnimationFrame(frame); tick(); }
    function stop() { cancelAnimationFrame(frame); synchronize(); }
    const events = ["seeking", "seeked", "timeupdate"];
    for (const event of events) audio.addEventListener(event, synchronize);
    audio.addEventListener("play", start);
    audio.addEventListener("pause", stop);
    start();
    return () => {
      cancelAnimationFrame(frame);
      for (const event of events) audio.removeEventListener(event, synchronize);
      audio.removeEventListener("play", start);
      audio.removeEventListener("pause", stop);
    };
  }, [cues, timestamps, hasAudio]);

  useEffect(() => {
    if (follow && activeTurn !== undefined) revealTranscriptTurn(transcript.current, activeTurn);
  }, [activeTurn, follow]);

  useEffect(() => {
    if (target === undefined || !targetEvent || query.isPending) return;
    revealTranscriptTurn(transcript.current, target);
    const turn = timestamps.find(item => item.sequence_no === target);
    if (turn && player.current) {
      if (player.current.readyState === 0) pendingSeek.current = turn.start;
      else player.current.currentTime = Math.min(turn.start, player.current.duration || turn.start);
    }
  }, [timestamps, query.isPending, target, targetEvent]);

  if (query.isPending) return <TableCardSkeleton />;
  if (query.error) return <ErrorNotice error={query.error} retry={() => void query.refetch()} />;
  return <div className="space-y-4">
    {hasAudio ? <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-4">
      <audio ref={player} preload="metadata" aria-label="Screening call recording"
        onError={() => setAudioError(true)} src={"/api/recruitment" + base + path + "/audio"}
        onLoadedMetadata={() => {
          const audio = player.current;
          if (!audio) return;
          setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
          if (pendingSeek.current !== undefined) { seek(pendingSeek.current); pendingSeek.current = undefined; }
        }} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)}
        onTimeUpdate={() => { if (player.current) setCurrent(player.current.currentTime); }}>
        <track kind="captions" srcLang="en" label="Call transcript" src={captions} />
      </audio>
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground"><AudioLines size={16} /> Call recording</div>
      <div className="relative h-9 overflow-hidden rounded-lg border bg-background" aria-hidden="true">
        {duration > 0 && timestamps.map((turn, index) => {
          const next = timestamps[index + 1]?.start ?? duration;
          const width = Math.max(0.25, (Math.min(next, duration) - turn.start) / duration * 100);
          return <span key={turn.sequence_no} className={cn("absolute inset-y-1 rounded-sm opacity-80", turn.speaker === "candidate" ? "bg-sky-400/70" : "bg-violet-400/70")}
            style={{ left: `${Math.min(100, turn.start / duration * 100)}%`, width: `${width}%` }} />;
        })}
        <div className="absolute inset-y-0 w-0.5 bg-foreground" style={{ left: `${duration > 0 ? current / duration * 100 : 0}%` }} />
      </div>
      <input aria-label="Seek recording" className="h-2 w-full cursor-pointer accent-primary" type="range" min={0} max={duration || 1} step={0.1}
        disabled={!duration || audioError} value={Math.min(current, duration || 1)} onChange={event => { setFollow(true); seek(Number(event.target.value)); }} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Button size="icon" variant="outline" aria-label="Back 10 seconds" disabled={audioError} onClick={() => seek(current - 10)}><RotateCcw size={17} /><span className="sr-only">10 seconds</span></Button>
          <Button size="icon" aria-label={playing ? "Pause recording" : "Play recording"} disabled={audioError} onClick={() => void togglePlay()}>
            {playing ? <Pause size={19} fill="currentColor" /> : <Play size={19} fill="currentColor" />}
          </Button>
          <span className="text-xs font-medium tabular-nums">{audioTime(current)} <span className="text-muted-foreground">/ {audioTime(duration)}</span></span>
        </div>
        <div className="flex items-center gap-2">
          <Button size="icon-sm" variant="ghost" aria-label={muted ? "Unmute" : "Mute"} onClick={() => { if (player.current) { player.current.muted = !player.current.muted; setMuted(player.current.muted); } }}>{muted ? <VolumeX size={17} /> : <Volume2 size={17} />}</Button>
          <label className="sr-only" htmlFor="playback-speed">Playback speed</label><select id="playback-speed" className="rounded-md border bg-background px-2 py-1.5 text-sm" defaultValue="1"
            onChange={event => { if (player.current) player.current.playbackRate = Number(event.target.value); }}>
            {[0.75, 1, 1.25, 1.5, 2].map(speed => <option value={speed} key={speed}>{speed}×</option>)}
          </select>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <div className="flex gap-3"><span className="flex items-center gap-1"><span className="size-2 rounded-full bg-violet-400" /> AI interviewer</span><span className="flex items-center gap-1"><span className="size-2 rounded-full bg-sky-400" /> Candidate</span></div>
        <Button size="xs" variant={follow ? "secondary" : "outline"} aria-pressed={follow} onClick={() => setFollow(!follow)}>Follow transcript</Button>
      </div>
      {audioError && <p role="status" className="text-sm text-destructive">The recording could not be played.</p>}
      {aligning ? <p role="status" className="text-xs text-muted-foreground">Synchronizing word timestamps. You can already seek by transcript turn.</p>
        : cues.length === 0 ? <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>Approximate turn timing</span>{query.data?.timing_status === "failed" && <Button size="xs" variant="outline" loading={retrying} onClick={() => void retry()}>Retry word sync</Button>}
        </div> : <p className="text-xs text-muted-foreground">Word-synced transcript · click any timed message or word</p>}
      {retryError && <ErrorNotice error={retryError} />}
    </div> : <p className="text-sm text-muted-foreground">Audio is unavailable for this attempt.</p>}
    <div ref={transcript} aria-label="Transcript messages" onWheel={() => setFollow(false)} onTouchMove={() => setFollow(false)}
      className="max-h-[37rem] space-y-4 overflow-y-auto overscroll-y-contain px-1 py-2">
      {!turns.length && <p className="text-sm text-muted-foreground">This attempt has no transcript.</p>}
      {turns.map(turn => {
        const candidate = turn.speaker === "candidate";
        const Speaker = candidate ? UserRound : Bot;
        const selected = activeTurn === turn.sequence_no;
        const canSeek = hasAudio && turn.start !== null;
        const jump = () => { if (turn.start != null) { setFollow(true); seek(turn.start); } };
        return <article key={turn.sequence_no} data-turn={turn.sequence_no} className={cn("flex items-start gap-2", candidate && "flex-row-reverse")}>
          <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-full", candidate ? "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200" : "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200")}><Speaker size={16} aria-hidden="true" /></span>
          <div className={cn("min-w-0 max-w-[88%] rounded-xl border px-3.5 py-3", candidate ? "bg-sky-50/70 dark:bg-sky-950/20" : "bg-violet-50/70 dark:bg-violet-950/20",
            selected ? "border-primary ring-1 ring-primary/40" : target === turn.sequence_no ? "border-primary/50" : "border-transparent")}>
            <button type="button" disabled={!canSeek} onClick={jump} className="mb-1.5 flex w-full items-center justify-between gap-3 text-left text-xs font-semibold enabled:hover:underline disabled:cursor-default">
              <span>{candidate ? "Candidate" : "AI interviewer"}</span>
              {turn.start !== null && <span className="flex shrink-0 items-center gap-1 font-normal tabular-nums text-muted-foreground">{canSeek && <Play size={11} />} {audioTime(turn.start)}</span>}
            </button>
            {canSeek && !turn.playback_words?.length ? <button type="button" onClick={jump} className="block w-full cursor-pointer whitespace-pre-wrap break-words text-left text-sm leading-7 hover:underline">{turn.turn_text}</button> : <p className="whitespace-pre-wrap break-words text-sm leading-7">
              {turn.turn_text.split(/(\s+)/u).map((chunk, index) => {
                const timing = turn.playback_words?.find(word => word.index === index);
                return timing && canSeek ? <button key={index} type="button" className={cn("inline rounded-sm text-left hover:underline", active?.turn === turn.sequence_no && active.word === index && "bg-primary text-primary-foreground")}
                  onClick={event => { event.stopPropagation(); setFollow(true); seek(timing.start_ms / 1000); }}>{chunk}</button>
                  : <Fragment key={index}>{chunk}</Fragment>;
              })}
            </p>}
          </div>
        </article>;
      })}
    </div>
  </div>;
}
