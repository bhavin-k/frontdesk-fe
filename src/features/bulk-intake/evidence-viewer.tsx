"use client";

import Image from "next/image";
import { BookOpen, ChevronLeft, ChevronRight, Quote } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useResource } from "@/features/dashboard/ui";
import { SourcePreviewSkeleton } from "./loading-skeletons";
import type { Citation } from "./types";

type Word = { text: string; x: number; y: number; width: number; height: number };
type Preview = { text: string; image: string | null; words: Word[]; width?: number; height?: number };

function normalized(text: string) {
  return text.normalize("NFKC").trim().toLowerCase().replace(/\s+/gu, " ");
}

function quoteRange(words: string[], quote: string) {
  const target = normalized(quote);
  if (!target) return null;
  const corpus = words.join(" ");
  const start = corpus.indexOf(target);
  if (start < 0 || corpus.indexOf(target, start + 1) >= 0) return null;
  return { start, end: start + target.length };
}

function matchedWords(words: string[], quote: string) {
  const tokens = words.map(normalized);
  const range = quoteRange(tokens, quote);
  let offset = 0;
  return tokens.map((token) => {
    const start = offset;
    offset += token.length + 1;
    return !!range && start < range.end && offset - 1 > range.start;
  });
}

function Transcript({ text, quote }: { text: string; quote: string }) {
  const words = [...text.matchAll(/\S+/gu)];
  const marks = matchedWords(words.map(([word]) => word), quote);
  const start = words[marks.indexOf(true)]?.index;
  const last = words[marks.lastIndexOf(true)];
  const end = last ? last.index + last[0].length : undefined;
  if (start === undefined || end === undefined) return <>{text}</>;
  return <>{text.slice(0, start)}<mark className="rounded bg-amber-200 text-amber-950">{text.slice(start, end)}</mark>{text.slice(end)}</>;
}

export function EvidenceLink({ citation, onSelect }: { citation: Citation; onSelect: () => void }) {
  return <button type="button" onClick={onSelect}
    className="group flex w-full items-start gap-3 rounded-lg border bg-muted/25 p-3 text-left text-sm hover:border-primary focus-visible:outline-2 focus-visible:outline-primary">
    <Quote size={16} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
    <span className="min-w-0">
      <span className="font-medium text-primary group-hover:underline">View CV page {citation.page}</span>
      <span className="mt-1 block break-words text-muted-foreground">{citation.quote}</span>
    </span>
  </button>;
}

export function EvidenceViewer({ file, count, page, citation, onPage, savedPages, loadingSource }: {
  file: string | null; count: number; page: number; citation?: Citation;
  onPage: (page: number) => void; savedPages?: { number: number; text: string }[] | null;
  loadingSource?: boolean;
}) {
  const preview = useResource<Preview>(`/phase2/files/${file}/pages/${page}`, { enabled: Boolean(file && count), staleTime: 300_000 });
  const loading = loadingSource || Boolean(file && count && preview.isPending);
  const image = preview.data?.image;
  const words = preview.data?.words ?? [];
  const quote = citation?.page === page ? citation.quote : "";
  const marks = matchedWords(words.map((word) => word.text), quote);
  const text = preview.data?.text ?? savedPages?.find((item) => item.number === page)?.text;
  return (
    <aside id="source-evidence" aria-label="Source evidence" className="min-w-0 space-y-4 self-start rounded-xl border bg-card p-4 lg:sticky lg:top-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-semibold"><BookOpen size={18} aria-hidden="true" />Source evidence</h2>
        {count > 0 && <div className="flex items-center gap-1 text-sm">
          <Button size="icon-sm" variant="outline" aria-label="Previous source page" disabled={page <= 1} onClick={() => onPage(page - 1)}>
            <ChevronLeft size={16} aria-hidden="true" />
          </Button>
          <span className="px-1 tabular-nums">Page {page} of {count}</span>
          <Button size="icon-sm" variant="outline" aria-label="Next source page" disabled={page >= count} onClick={() => onPage(page + 1)}>
            <ChevronRight size={16} aria-hidden="true" />
          </Button>
        </div>}
      </div>
      {quote && <blockquote className="break-words border-l-2 border-amber-400 bg-amber-50 p-3 text-sm text-amber-950 dark:bg-amber-950 dark:text-amber-100">{quote}</blockquote>}
      {loading && <SourcePreviewSkeleton />}
      {image && preview.data?.width && preview.data.height && (
        <div className="relative overflow-hidden rounded-md border">
          <Image unoptimized src={image} alt={`Source document, page ${page}`} width={preview.data.width} height={preview.data.height}
            className="block h-auto w-full" />
          {words.map((word, index) => marks[index] && <span key={index} aria-hidden="true"
            className="pointer-events-none absolute rounded-xs bg-amber-300/40 ring-1 ring-inset ring-amber-500"
            style={{ left: word.x * 100 + "%", top: word.y * 100 + "%", width: word.width * 100 + "%", height: word.height * 100 + "%" }} />)}
        </div>
      )}
      {quote && image && !marks.includes(true) && text &&
        <p className="text-xs text-muted-foreground">This page has no verified highlight coordinates. See the saved transcript below.</p>}
      {text && <details open={!image || Boolean(quote && !marks.includes(true))} className="rounded-md border p-3 text-sm" key={page + quote}>
        <summary className="cursor-pointer font-medium">Page transcript</summary>
        <div className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap break-words text-muted-foreground">
          <Transcript text={text} quote={quote} />
        </div>
      </details>}
      {!loading && (!file || !count || preview.error || preview.data && !image) && !text && (
        <p className="text-sm text-muted-foreground">A source preview is unavailable for this revision.</p>
      )}
    </aside>
  );
}
