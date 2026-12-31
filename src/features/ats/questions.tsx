"use client";

import Link from "next/link";
import { toast } from "sonner";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { ArrowUpRight, BookOpenCheck, Clock, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useBusiness } from "@/features/dashboard/business-context";
import { EmptyState, ErrorNotice, PageIntro, useResource } from "@/features/dashboard/ui";
import { TableCardSkeleton } from "@/components/loading-skeletons";
import { RefreshFailed } from "@/components/refresh-failed";
import { BackLink, Pagination, SearchBox, useListControls } from "@/features/bulk-intake/list-controls";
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
type Bank = { id: string; name: string; question_count: number; version: number; duration_minutes: number;
  openings: { id: string; title: string; status: string }[] };
type BankDetail = Omit<Bank, "question_count"> & { questions: Question[]; archived_at: string | null };
type QuestionSets = {
  assigned: string | null;
  information_fields?: string[];
  items: Bank[];
  total: number;
};
const endpoint = "/ats/question-sets";
const pickerSize = 5;
const selectStyle = "h-9 rounded-md border bg-background px-2 text-sm";
const blankQuestion = (): Question => ({
  prompt_text: "", category: "technical", required: true, allow_follow_up: false,
  rubric: [{ description: "", points: 10 }],
});

export function ScreeningQuestions() {
  const params = useSearchParams();
  const opening = params.get("opening");
  const edit = params.get("edit");
  const detail = useResource<BankDetail>(endpoint + "/" + edit, { enabled: Boolean(edit) });
  if (edit) {
    if (detail.isPending) return <TableCardSkeleton />;
    if (detail.error && !detail.data) return <ErrorNotice error={detail.error} retry={() => void detail.refetch()} />;
    // Keep the editor mounted when a background refetch fails, so unsaved edits survive.
    if (detail.data) return <>
      {detail.error && <RefreshFailed retry={() => void detail.refetch()} retrying={detail.isFetching} />}
      <QuestionEditor key={detail.data.id} opening={opening} initial={detail.data} />
    </>;
  }
  if (opening || params.get("new")) return <QuestionEditor key={opening ?? "new"} opening={opening} />;
  return <QuestionBankLibrary />;
}

function QuestionBankLibrary() {
  const controls = useListControls();
  const search = controls.params.get("q") ?? "";
  const query = controls.query();
  if (search) query.set("q", search);
  const sets = useResource<QuestionSets>(endpoint + "?" + query);
  return <section className="space-y-5">
    <PageIntro title="Question bank" description="Manage reusable screening questions, scoring rubrics and the job openings using them."
      actions={<Button render={<Link href="/dashboard/question-studio?new=true" />}><Plus size={16} /> Create question bank</Button>} />
    <div className="flex flex-wrap items-center gap-3">
      <SearchBox label="Search banks or job openings" value={search} onChange={q => controls.change({ q })} />
      {sets.data && <span className="text-sm text-muted-foreground">{sets.data.total} question banks</span>}
    </div>
    {sets.isPending && <TableCardSkeleton />}
    {sets.error && <ErrorNotice error={sets.error} retry={() => void sets.refetch()} />}
    {sets.data && <>
      {sets.data.items.length ? <ul className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
        {sets.data.items.map(bank => <li key={bank.id} className="flex min-w-0 flex-col gap-4 rounded-xl border bg-card p-5">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><BookOpenCheck size={20} /></div>
            <div className="min-w-0 flex-1"><Link href={"/dashboard/question-studio?edit=" + bank.id}
              className="block break-words font-semibold hover:underline">{bank.name}</Link>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                <span>Version {bank.version}</span><span>{bank.question_count} questions</span>
                <span className="flex items-center gap-1"><Clock size={13} /> {bank.duration_minutes} min</span>
              </div>
            </div>
          </div>
          <div className="flex-1 border-t pt-3">
            <p className="mb-2 text-xs font-medium text-muted-foreground">Mapped job openings</p>
            {bank.openings.length ? <ul className="flex flex-wrap gap-1.5">{bank.openings.map(job =>
              <li key={job.id}><Link href={"/dashboard/openings/" + job.id + "?view=uploaded"} className="inline-flex items-center gap-1 rounded-md border bg-muted/30 px-2 py-1 text-xs font-medium hover:underline">{job.title}<ArrowUpRight size={12} /></Link></li>)}</ul>
              : <p className="text-sm text-muted-foreground">Available for assignment</p>}
          </div>
          <Button variant="outline" render={<Link href={"/dashboard/question-studio?edit=" + bank.id} />}>Edit question bank <ArrowUpRight size={14} /></Button>
        </li>)}
      </ul> : <EmptyState icon={<BookOpenCheck />} title="No question banks found" description="Create a bank of questions and rubrics to use in screening." />}
      <Pagination total={sets.data.total} page={controls.page} size={controls.size} onPage={page => controls.change({ page: String(page) })} />
    </>}
  </section>;
}

function QuestionEditor({ opening, initial }: { opening: string | null; initial?: BankDetail }) {
  const { t } = useTranslation("recruitment");
  const router = useRouter();
  const openings = useResource<{ openings: { id: string; title: string }[] }>("/ats/pipeline?limit=1");
  const [duration, setDuration] = useState(initial?.duration_minutes ?? 10);
  const { base, business } = useBusiness();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const query = new URLSearchParams({ opening: opening ?? "", limit: String(pickerSize), offset: "0" });
  // Opening settings and assignment stay mounted while HR browses other results.
  const sets = useResource<QuestionSets>(endpoint + "?" + query, { enabled: Boolean(opening && !initial) });
  const browsing = page > 1 || Boolean(search);
  query.set("offset", String((page - 1) * pickerSize));
  if (search) query.set("q", search);
  const filteredSets = useResource<QuestionSets>(endpoint + "?" + query, { enabled: browsing });
  const results = browsing ? filteredSets : sets;
  const [mode, setMode] = useState<"manual" | "paste" | "import">("manual");
  const [text, setText] = useState("");
  const [file, setFile] = useState<File>();
  const [name, setName] = useState(initial?.name ?? "");
  const [questions, setQuestions] = useState<Question[]>(initial?.questions ?? []);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<Error>();
  const [notice, setNotice] = useState("");
  const canWrite = Boolean(base && business?.role !== "viewer" && !initial?.archived_at);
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
    <BackLink fallback="/dashboard/question-studio" label="Back to question banks" />
    <PageIntro title={initial ? "Edit question bank" : opening ? "Screening questions" : "Create question bank"} description={initial ? "Changes publish a new version for future screenings." : "Prepare and publish questions and rubrics for AI screening."}
      actions={opening && <Button variant="outline" render={<Link href={"/dashboard/openings/" + opening + "?view=uploaded"} />}>Back to opening</Button>} />
    {initial?.archived_at && <p className="rounded-lg border bg-muted p-4 text-sm">This version has been replaced. Open the current bank from the library.</p>}
    {initial && <div className="rounded-lg border bg-card p-4 text-sm">
      <p className="font-medium">Currently mapped openings</p>
      <p className="mt-1 text-muted-foreground">{initial.openings.map(job => job.title).join(", ") || "Available for assignment"}</p>
    </div>}
    {!initial && <>
    <label className="block max-w-md space-y-2 text-sm font-medium">Job opening
      <select className={selectStyle + " block w-full"} value={opening ?? ""} disabled={working}
        onChange={(event) => router.replace("/dashboard/question-studio" +
          (event.target.value ? "?opening=" + encodeURIComponent(event.target.value) : "?new=true"))}>
        <option value="">No opening (reusable bank)</option>
        {opening && !openings.data?.openings.some((item) => item.id === opening) &&
          <option value={opening}>Selected opening</option>}
        {openings.data?.openings.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
      </select>
    </label>
    {openings.data && openings.data.openings.length === 0 && <p role="status" className="max-w-xl text-sm text-muted-foreground">
      Create or upload a <Link href="/dashboard/openings" className="font-medium underline">job opening</Link> to assign this question bank. You can also save it for later.
    </p>}
    {opening && base && canWrite && sets.data && <ScreeningInformation key={opening} base={base}
      opening={opening} selected={sets.data.information_fields ?? []} refresh={() => sets.refetch()} />}
    {opening && <section className="space-y-3 rounded-xl border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">Published question sets</h2>
        {(browsing || (sets.data?.total ?? 0) > pickerSize) && <SearchBox label={t("searchPublishedSets")}
          value={search} onChange={value => { setSearch(value); setPage(1); }} />}
      </div>
      {results.isPending && <p role="status" className="text-sm text-muted-foreground">Loading question sets…</p>}
      {results.error && <ErrorNotice error={results.error} retry={() => void results.refetch()} />}
      {results.data?.items.length ? <ul className="divide-y">{results.data.items.map((item) => <li key={item.id}
        className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm">
        <Link href={"/dashboard/question-studio?edit=" + item.id} className="hover:underline"><strong>{item.name}</strong> · {item.question_count} questions</Link>
        {sets.data?.assigned === item.id ? <span className="text-muted-foreground">Assigned to this opening</span>
          : opening && canWrite && <Button size="sm" variant="outline" disabled={working} onClick={() => void execute(async () => {
            await api(base + endpoint + "/" + item.id + "/assign", {
              method: "POST", body: JSON.stringify({ opening_id: opening }),
            });
            await sets.refetch();
            toast.success("Question bank assigned to the opening.");
          })}>Use for this opening</Button>}
      </li>)}</ul> : results.data && <p className="text-sm text-muted-foreground">
        {search ? t("noMatchingSets") : "Publish a set to use it in screening."}</p>}
      {results.data && (results.data.total > pickerSize || page > 1) &&
        <Pagination total={results.data.total} page={page} size={pickerSize} onPage={setPage} />}
    </section>}</>}
    {(canWrite || Boolean(initial)) && <section className="space-y-4 rounded-xl border bg-card p-5">
      <h2 className="font-semibold">{initial ? "Questions and scoring" : "Create a question set"}</h2>
      {!canWrite && <p className="text-sm text-muted-foreground">This bank is read-only.</p>}
      <fieldset disabled={!canWrite || working} className="space-y-4">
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
          await api(base + endpoint, { method: "POST", body: JSON.stringify({ name, opening_id: opening, replaces: initial?.id ?? null, questions, duration_minutes: duration }) });
          if (initial || !opening) {
            router.push("/dashboard/question-studio");
            return;
          }
          setName("");
          setQuestions([]);
          setPage(1);
          setSearch("");
          await sets.refetch();
          toast.success(opening ? "Question bank published and assigned." : "Question bank published.");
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
          <p className="text-sm font-medium">Scoring rubric · {question.rubric.reduce((sum, item) => sum + item.points, 0)} pts</p>
          {index === 0 && <p className="text-xs text-muted-foreground">{t("rubricHelp")}</p>}
          {question.rubric.some(item => /^unspecified in source/i.test(item.description.trim())) &&
            <p className="text-sm text-amber-800 dark:text-amber-300">{t("missingRubric")}</p>}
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
          <Button type="submit" loading={working} disabled={!valid || !canWrite}>{initial ? "Publish updated bank" : "Publish question set"}</Button>
        </div>
      </form>
      </fieldset>
    </section>}
  </section>;
}
