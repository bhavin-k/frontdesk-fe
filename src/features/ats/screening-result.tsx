"use client";

import Link from "next/link";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { TableCardSkeleton } from "@/components/loading-skeletons";
import { BackLink, useListControls, withReturn } from "@/features/bulk-intake/list-controls";
import { useBusiness } from "@/features/dashboard/business-context";
import { ErrorNotice, PageIntro, useResource } from "@/features/dashboard/ui";
import { cn } from "@/lib/utils";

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
  interrupted: boolean; playback_words: Word[] | null };
type Transcript = { turns: Turn[]; audio_available: boolean; timing_status: string };
type Cue = { turn: number; word: number; start: number; end: number };
const resultPath = "/ats/screenings/";
const scoreText = (value: Score) => value === null ? "Pending" : Number(value).toFixed(2) + "%";
const captionTime = (milliseconds: number) => new Date(milliseconds).toISOString().slice(11, 23);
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
          {data.questions.map((question) => <article key={question.position} className="space-y-2 border-t pt-4">
            <div className="flex justify-between gap-3 text-sm">
              <h3 className="font-medium">{question.position}. {question.prompt_text}</h3>
              <strong className="whitespace-nowrap">{question.score !== null ? scoreText(question.score)
                : question.answer_status === "needs_review" ? "Needs review" : "—"}</strong>
            </div>
            {question.grade_reason && <p className="text-sm text-muted-foreground">{question.grade_reason}</p>}
            {question.evidence.map((evidence) => <Button key={evidence.attempt_id + ":" + evidence.sequence_no}
              size="sm" variant="outline" type="button" onClick={() => {
                setChosen(evidence.attempt_id);
                setTarget({ ...evidence });
              }}>Jump to answer</Button>)}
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
  const [active, setActive] = useState<Cue>();
  const [follow, setFollow] = useState(true);
  const [audioError, setAudioError] = useState(false);
  const cues = useMemo(() => (query.data?.turns ?? []).flatMap((turn) => (turn.playback_words ?? []).map((word) => ({
    turn: turn.sequence_no, word: word.index, start: word.start_ms / 1000, end: word.end_ms / 1000,
  }))).sort((a, b) => a.start - b.start), [query.data]);
  const captions = useMemo(() => captionsUrl(query.data?.turns ?? []), [query.data]);

  useEffect(() => {
    const audio = player.current;
    if (!audio) return;
    let frame = 0;
    function synchronize() {
      if (!audio) return;
      const cue = cues.find((item) => item.start <= audio.currentTime && audio.currentTime < item.end);
      setActive((previous) => previous === cue ? previous : cue);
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
  }, [cues]);

  useEffect(() => {
    if (follow && active) transcript.current?.querySelector(`[data-turn="${active.turn}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active?.turn, active, follow]);

  useEffect(() => {
    if (target === undefined || !targetEvent || query.isPending) return;
    transcript.current?.querySelector(`[data-turn="${target}"]`)?.scrollIntoView({ block: "nearest" });
    const cue = cues.find((item) => item.turn === target);
    if (cue && player.current) player.current.currentTime = cue.start;
  }, [cues, query.isPending, target, targetEvent]);

  if (query.isPending) return <TableCardSkeleton />;
  if (query.error) return <ErrorNotice error={query.error} retry={() => void query.refetch()} />;
  return <div className="space-y-4">
    {query.data?.audio_available && base ? <div className="space-y-2">
      <audio ref={player} controls preload="metadata" aria-label="Screening call recording" className="w-full"
        onError={() => setAudioError(true)} src={"/api/recruitment" + base + path + "/audio"}>
        <track kind="captions" srcLang="en" label="Call transcript" src={captions} />
      </audio>
      {audioError && <p role="status" className="text-sm text-muted-foreground">The recording could not be played.</p>}
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <label>Playback speed <select className="rounded-md border bg-background px-2 py-1"
          defaultValue="1" onChange={(event) => { if (player.current) player.current.playbackRate = Number(event.target.value); }}>
          {[0.75, 1, 1.25, 1.5, 2].map((speed) => <option value={speed} key={speed}>{speed}×</option>)}
        </select></label>
        {cues.length > 0 && <Button size="sm" variant={follow ? "secondary" : "outline"} type="button"
          aria-pressed={follow} onClick={() => setFollow(!follow)}>Follow audio</Button>}
      </div>
      {cues.length === 0 && <p className="text-xs text-muted-foreground">
        {query.data.timing_status === "queued" || query.data.timing_status === "leased"
          ? "Synchronizing the transcript…" : "Word highlighting is unavailable for this recording."}
      </p>}
    </div> : <p className="text-sm text-muted-foreground">Audio is unavailable for this attempt.</p>}
    <div ref={transcript} aria-label="Transcript messages"
      onWheel={() => setFollow(false)} onTouchMove={() => setFollow(false)}
      className="max-h-[32rem] space-y-4 overflow-y-auto px-1 py-2">
      {!query.data?.turns.length && <p className="text-sm text-muted-foreground">This attempt has no transcript.</p>}
      {query.data?.turns.map((turn) => <article key={turn.sequence_no} data-turn={turn.sequence_no}
        className={cn("max-w-[92%] rounded-xl border px-4 py-3 text-sm",
          turn.speaker === "candidate" ? "ml-auto bg-primary/5" : "bg-muted/50",
          (active?.turn === turn.sequence_no || target === turn.sequence_no) && "border-primary/50")}>
        <p className="mb-1 font-medium">{turn.speaker === "candidate" ? "Candidate" : "AI interviewer"}</p>
        <p className="whitespace-pre-wrap leading-7">{turn.turn_text.split(/(\s+)/u).map((chunk, index) => {
          const timing = turn.playback_words?.find((word) => word.index === index);
          return timing && query.data?.audio_available
            ? <button key={index} type="button" className={cn("rounded-sm text-left hover:underline",
              active?.turn === turn.sequence_no && active.word === index && "bg-primary px-0.5 text-primary-foreground")}
              onClick={() => { if (player.current) player.current.currentTime = timing.start_ms / 1000; }}>{chunk}</button>
            : <Fragment key={index}>{chunk}</Fragment>;
        })}</p>
      </article>)}
    </div>
  </div>;
}
