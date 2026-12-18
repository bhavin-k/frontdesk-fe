"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useBusiness } from "@/features/dashboard/business-context";
import { ErrorNotice, PageIntro, useResource } from "@/features/dashboard/ui";
import { api } from "@/features/recruitment/api";
import { ScreeningInformation } from "./screening-information";

type Question = {
  prompt_text: string;
  category: "technical" | "general";
  rubric: { description: string; points: number }[];
  required: boolean;
  allow_follow_up: boolean;
  source?: { page: number; quote: string } | null;
};
type QuestionSets = {
  assigned: string | null;
  information_fields?: string[];
  items: { id: string; name: string; question_count: number }[];
};
const endpoint = "/ats/question-sets";
const selectStyle = "h-9 rounded-md border bg-background px-2 text-sm";
const blankQuestion = (): Question => ({
  prompt_text: "", category: "technical", required: true, allow_follow_up: false,
  rubric: [{ description: "", points: 10 }],
});

export function ScreeningQuestions() {
  const { t } = useTranslation("recruitment");
  const opening = useSearchParams().get("opening");
  const router = useRouter();
  const openings = useResource<{ openings: { id: string; title: string }[] }>("/ats/pipeline?limit=1");
  const [duration, setDuration] = useState(10);
  const { base, business } = useBusiness();
  const sets = useResource<QuestionSets>(endpoint + (opening ? "?opening=" + encodeURIComponent(opening) : ""));
  const [mode, setMode] = useState<"manual" | "paste" | "import">("manual");
  const [text, setText] = useState("");
  const [file, setFile] = useState<File>();
  const [name, setName] = useState("");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<Error>();
  const [notice, setNotice] = useState("");
  const canWrite = Boolean(base && business?.role !== "viewer");
  const valid = name.trim() && questions.length && questions.every((question) =>
    question.prompt_text.trim() && question.rubric.every((item) => item.description.trim() && item.points > 0));

  async function execute(action: () => Promise<void>) {
    setWorking(true);
    setError(undefined);
    setNotice("");
    try { await action(); }
    catch (cause) { setError(cause as Error); }
    finally { setWorking(false); }
  }

  function replace(index: number, question: Question) {
    setQuestions((current) => current.map((item, at) => at === index ? question : item));
  }

  function move(index: number, target: number) {
    setQuestions((current) => {
      const reordered = [...current];
      [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
      return reordered;
    });
  }

  return <section className="space-y-5">
    <PageIntro title="Question bank" description="Prepare and publish the questions for a job opening."
      actions={opening && <Button variant="outline" render={<Link href={"/dashboard/openings/" + opening + "?view=uploaded"} />}>Back to opening</Button>} />
    <label className="block max-w-md space-y-2 text-sm font-medium">Job opening
      <select className={selectStyle + " block w-full"} value={opening ?? ""} disabled={working}
        onChange={(event) => router.replace("/dashboard/question-studio" +
          (event.target.value ? "?opening=" + encodeURIComponent(event.target.value) : ""))}>
        <option value="">Select an opening</option>
        {opening && !openings.data?.openings.some((item) => item.id === opening) &&
          <option value={opening}>Selected opening</option>}
        {openings.data?.openings.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
      </select>
    </label>
    {openings.data && openings.data.openings.length === 0 && <p role="status" className="max-w-2xl text-sm text-muted-foreground">
      No openings are available for screening questions yet. An opening shows up here once its job description is published (Bulk Match, then Upload JDs).
    </p>}
    {opening && base && canWrite && sets.data && <ScreeningInformation key={opening} base={base}
      opening={opening} selected={sets.data.information_fields ?? []} refresh={() => sets.refetch()} />}
    <section className="space-y-3 rounded-xl border bg-card p-5">
      <h2 className="font-semibold">Published question sets</h2>
      {sets.isPending && <p role="status" className="text-sm text-muted-foreground">Loading question sets…</p>}
      {sets.error && <ErrorNotice error={sets.error} retry={() => void sets.refetch()} />}
      {sets.data?.items.length ? <ul className="divide-y">{sets.data.items.map((item) => <li key={item.id}
        className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm">
        <span><strong>{item.name}</strong> · {item.question_count} questions</span>
        {sets.data?.assigned === item.id ? <span className="text-muted-foreground">Assigned to this opening</span>
          : opening && canWrite && <Button size="sm" variant="outline" disabled={working} onClick={() => void execute(async () => {
            await api(base + endpoint + "/" + item.id + "/assign", {
              method: "POST", body: JSON.stringify({ opening_id: opening }),
            });
            await sets.refetch();
            setNotice("Question set assigned to the opening.");
          })}>Use for this opening</Button>}
      </li>)}</ul> : sets.data && <p className="text-sm text-muted-foreground">Publish a set to use it in screening.</p>}
    </section>
    {canWrite && opening && <section className="space-y-4 rounded-xl border bg-card p-5">
      <h2 className="font-semibold">Create a question set</h2>
      <div className="flex flex-wrap gap-2" aria-label="How to add questions">
        {([["manual", "Add manually"], ["paste", "Paste text"], ["import", "Import Markdown, TXT, or PDF"]] as const).map(([key, label]) =>
          <Button size="sm" variant={mode === key ? "default" : "outline"} key={key} aria-pressed={mode === key}
            disabled={working} onClick={() => setMode(key)}>{label}</Button>)}
      </div>
      {mode === "paste" && <label htmlFor="question-source" className="block text-sm font-medium">Questions and scoring notes
        <Textarea id="question-source" className="mt-2" value={text} rows={5} maxLength={40000} onChange={(event) => setText(event.target.value)} />
      </label>}
      {mode === "import" && <Input type="file" accept=".md,.txt,.pdf" aria-label="Question source file"
        onChange={(event) => setFile(event.target.files?.[0])} />}
      {mode !== "manual" && <Button variant="outline" loading={working}
        disabled={mode === "paste" ? !text.trim() : !file} onClick={() => void execute(async () => {
          const form = new FormData();
          if (mode === "paste") form.set("text", text);
          else if (file) form.set("file", file);
          const result = await api<{ name?: string; questions: Question[] }>(base + endpoint + "/import", { method: "POST", body: form });
          if (result.questions.length && result.name) {
            const suggestedName = result.name;
            setName((current) => current.trim() ? current : suggestedName);
          }
          setQuestions((current) => [...current, ...result.questions].slice(0, 30));
          setNotice(result.questions.length ? "Review the imported questions and points before publishing." : "No questions were found.");
        })}>Read questions</Button>}
      <form className="space-y-4" onSubmit={(event) => {
        event.preventDefault();
        if (!valid) return;
        void execute(async () => {
          await api(base + endpoint, { method: "POST", body: JSON.stringify({ name, opening_id: opening, questions, duration_minutes: duration }) });
          setName("");
          setQuestions([]);
          await sets.refetch();
          setNotice(opening ? "Question set published and assigned." : "Question set published.");
        });
      }}>
        <label htmlFor="question-set-name" className="block text-sm font-medium">Set name
          <Input id="question-set-name" className="mt-2" value={name} required maxLength={150} onChange={(event) => setName(event.target.value)} />
        </label>
        <label htmlFor="screening-duration" className="block max-w-xs space-y-2 text-sm font-medium">Total screening time (minutes)
          <Input id="screening-duration" type="number" required min={5} max={30} value={duration}
            onChange={(event) => setDuration(event.target.valueAsNumber)} />
        </label>
        {questions.map((question, index) => <fieldset key={index} className="space-y-3 rounded-lg border bg-background p-3">
          <legend className="px-2 text-sm font-medium">Question {index + 1}</legend>
          <Textarea aria-label={"Question " + (index + 1)} required value={question.prompt_text} maxLength={300}
            onChange={(event) => replace(index, { ...question, prompt_text: event.target.value })} />
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <select className={selectStyle} aria-label="Question category" value={question.category}
              onChange={(event) => replace(index, { ...question, category: event.target.value as Question["category"] })}>
              <option value="technical">Technical</option>
              <option value="general">General</option>
            </select>
            <label className="flex items-center gap-2"><input type="checkbox" checked={question.required}
              onChange={(event) => replace(index, { ...question, required: event.target.checked })} /> {t("required")}</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={question.allow_follow_up}
              onChange={(event) => replace(index, { ...question, allow_follow_up: event.target.checked })} /> Allow follow-up</label>
            <Button type="button" size="sm" variant="ghost" disabled={index === 0} onClick={() => move(index, index - 1)}>Move up</Button>
            <Button type="button" size="sm" variant="ghost" disabled={index === questions.length - 1} onClick={() => move(index, index + 1)}>Move down</Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setQuestions((current) => current.filter((_, at) => at !== index))}>Remove</Button>
          </div>
          {question.source && <p className="text-xs text-muted-foreground">Source page {question.source.page} · {question.source.quote}</p>}
          <p className="text-sm font-medium">Scoring rubric</p>
          {question.rubric.map((criterion, item) => <div key={item} className="flex gap-2">
            <Input aria-label="What a good answer includes" placeholder="What a good answer includes" required maxLength={300}
              value={criterion.description} onChange={(event) => replace(index, { ...question, rubric: question.rubric.map((c, at) =>
                at === item ? { ...c, description: event.target.value } : c) })} />
            <Input className="w-24" aria-label="Points" type="number" min={1} max={100} required value={criterion.points}
              onChange={(event) => replace(index, { ...question, rubric: question.rubric.map((c, at) =>
                at === item ? { ...c, points: Number(event.target.value) } : c) })} />
            {question.rubric.length > 1 && <Button size="sm" type="button" variant="ghost"
              onClick={() => replace(index, { ...question, rubric: question.rubric.filter((_, at) => at !== item) })}>Remove</Button>}
          </div>)}
          <Button size="sm" type="button" variant="outline" disabled={question.rubric.length >= 8}
            onClick={() => replace(index, { ...question, rubric: [...question.rubric, { description: "", points: 10 }] })}>Add criterion</Button>
        </fieldset>)}
        {error && <ErrorNotice error={error} />}
        {notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" disabled={working || questions.length >= 30}
            onClick={() => setQuestions((current) => [...current, blankQuestion()])}>Add question</Button>
          <Button type="submit" loading={working} disabled={!valid}>Publish question set</Button>
        </div>
      </form>
    </section>}
  </section>;
}
