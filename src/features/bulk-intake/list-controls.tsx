"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { workspacePath } from "./workspace";

const size = 20;
const debounceMs = 300;
const selectStyle = "h-9 rounded-md border bg-background px-2 text-sm";

export function useListControls() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const page = Math.min(50_000, Math.max(1, Math.floor(Number(params.get("page")) || 1)));
  function change(patch: Record<string, string>) {
    const next = new URLSearchParams(params);
    next.delete("page");
    for (const [name, value] of Object.entries(patch)) {
      if (value) next.set(name, value);
      else next.delete(name);
    }
    router.replace(pathname + (next.size ? "?" + next : ""), { scroll: false });
  }
  function query(defaultSort?: string) {
    const result = new URLSearchParams({ limit: String(size), offset: String((page - 1) * size) });
    if (defaultSort) {
      const [sort, direction] = (params.get("order") || defaultSort).split(":");
      result.set("sort", sort);
      result.set("direction", direction || "desc");
    }
    return result;
  }
  return { page, size, params, change, query, here: pathname + (params.size ? "?" + params : "") };
}

export function SearchBox({ value, label, onChange }: {
  value: string; label: string; onChange: (value: string) => void;
}) {
  const [draft, setDraft] = useState({ from: value, text: value });
  const text = draft.from === value ? draft.text : value;
  useEffect(() => {
    if (text === value) return;
    const timer = window.setTimeout(() => onChange(text.trim()), debounceMs);
    return () => window.clearTimeout(timer);
  }, [text, value, onChange]);
  return (
    <label className="relative min-w-44 flex-1 sm:max-w-md">
      <span className="sr-only">{label}</span>
      <Search size={16} className="pointer-events-none absolute left-3 top-2.5 text-muted-foreground" aria-hidden="true" />
      <Input type="search" className="h-9 pl-9" placeholder={label} maxLength={120} value={text}
        onChange={(event) => setDraft({ from: value, text: event.target.value })} />
    </label>
  );
}

export function SelectFilter({ label, value, onChange, children }: {
  label: string; value: string; onChange: (value: string) => void; children: ReactNode;
}) {
  return <label className="flex items-center gap-2 text-sm font-medium">
    {label}<select className={selectStyle} value={value} onChange={(event) => onChange(event.target.value)}>
      {children}
    </select>
  </label>;
}

export function Pagination({ total, page, size, onPage }: {
  total: number; page: number; size: number; onPage: (page: number) => void;
}) {
  const last = Math.max(1, Math.ceil(total / size));
  const firstItem = page > last || !total ? 0 : (page - 1) * size + 1;
  const lastItem = firstItem ? Math.min(total, page * size) : 0;
  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 text-sm">
      <span className="text-muted-foreground">{firstItem}–{lastItem} of {total}</span>
      <div className="flex items-center gap-2">
        {page > last ? <Button variant="outline" size="sm" onClick={() => onPage(last)}>Return to results</Button> :
          <>
            <Button variant="outline" size="sm" disabled={page === 1} onClick={() => onPage(page - 1)}>
              <ChevronLeft size={16} aria-hidden="true" /> Previous
            </Button>
            <span className="px-1 tabular-nums">{page} / {last}</span>
            <Button variant="outline" size="sm" disabled={page === last} onClick={() => onPage(page + 1)}>
              Next <ChevronRight size={16} aria-hidden="true" />
            </Button>
          </>}
      </div>
    </nav>
  );
}

export function withReturn(href: string, source: string) {
  return href + "?from=" + encodeURIComponent(source);
}

export function BackLink({ fallback, label }: { fallback: string; label: string }) {
  const from = useSearchParams().get("from");
  const path = from?.split("?")[0];
  const allowed = path === workspacePath || (
    path?.startsWith(workspacePath + "/") && /^[/\w-]+$/.test(path)
  );
  return <Button variant="ghost" size="sm" render={<Link href={allowed && from ? from : fallback} />}>
    <ChevronLeft size={16} aria-hidden="true" /> {label}
  </Button>;
}
