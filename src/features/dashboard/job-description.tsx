"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Renders a plain-text job description as readable sections.
 * Recognises: ALL-CAPS lines or "# Heading" as section titles, "Heading:" lines as sub-headings,
 * "Label: text" as a labelled fact, "- item" as bullets, and short one-line blocks inside list-like
 * sections (requirements, offers, responsibilities) as bullets. Anything else stays a paragraph.
 * The stored text is never changed; this is display only.
 */

type Block =
  | { kind: "p"; text: string }
  | { kind: "sub"; text: string }
  | { kind: "fact"; label: string; text: string }
  | { kind: "ul"; items: string[] };
type Section = { title: string; blocks: Block[] };

const LISTY = /requirement|required|preferred|good to have|nice to have|offer|fits you|responsibilit|work on|benefit|qualif|skills/i;
const SECTION_TITLE = /^(?:about (?:the role|us|the company)|job (?:description|summary|overview)|role (?:overview|summary)|(?:key |job |core )?responsibilities|(?:minimum |preferred |required |technical |essential )?(?:requirements|qualifications|skills|experience)|what (?:you will do|you bring|we offer)|benefits|compensation|education|how to apply|nice to have|good to have)$/i;
const isCaps = (line: string) =>
  line.length > 2 && line.length < 70 && /[A-Z]/.test(line) && line === line.toUpperCase() && !/[.!?]$/.test(line);
const titleCase = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();

export function parseJobDescription(raw: string): Section[] {
  const sections: Section[] = [{ title: "", blocks: [] }];
  // PDF extraction often puts headings next to the previous paragraph without blank lines.
  const blocks = raw.replace(/\r/g, "").split("\n").reduce<string[]>((result, value) => {
    const line = value.trim();
    const heading = line.replace(/:$/, "");
    if (!line || /^#{1,3}\s+/.test(line) || SECTION_TITLE.test(heading) || (isCaps(heading) && heading.includes(" "))) {
      result.push(line, "");
    } else {
      const last = result.length - 1;
      if (last < 0) result.push(line);
      else result[last] += (result[last] ? "\n" : "") + line;
    }
    return result;
  }, []).map((block) => block.trim()).filter(Boolean);
  for (const block of blocks) {
    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
    const first = lines[0];
    const md = /^#{1,3}\s+(.+)$/.exec(first);
    const heading = first.replace(/:$/, "");
    if (md || (lines.length === 1 && (SECTION_TITLE.test(heading) || (isCaps(heading) && heading.includes(" "))))) {
      sections.push({ title: md ? md[1] : isCaps(heading) ? titleCase(heading) : heading, blocks: [] });
      lines.shift();
      if (!lines.length) continue;
    }
    const current = sections[sections.length - 1];
    const listy = LISTY.test(current.title);
    if (lines.every((l) => /^[-*•]\s+/.test(l))) {
      current.blocks.push({ kind: "ul", items: lines.map((l) => l.replace(/^[-*•]\s+/, "")) });
      continue;
    }
    for (const line of lines) {
      const text = line.replace(/^[-*•]\s+/, "");
      const sub = /^(.{2,60}):$/.exec(text);
      const fact = /^([A-Z][^:.]{1,34}):\s+(.+)$/.exec(text);
      const last = current.blocks[current.blocks.length - 1];
      if (sub) current.blocks.push({ kind: "sub", text: sub[1] });
      else if (fact && !listy) current.blocks.push({ kind: "fact", label: fact[1], text: fact[2] });
      else if (/^[-*•]\s+/.test(line) || (listy && text.length <= 260)) {
        if (last?.kind === "ul") last.items.push(text);
        else current.blocks.push({ kind: "ul", items: [text] });
      } else current.blocks.push({ kind: "p", text });
    }
  }
  return sections.filter((s) => s.title || s.blocks.length);
}

function BlockView({ block }: { block: Block }) {
  switch (block.kind) {
    case "sub":
      return <h4 className="mt-3 text-sm font-semibold first:mt-0">{block.text}</h4>;
    case "fact":
      return (
        <p className="text-sm leading-relaxed">
          <span className="font-medium">{block.label}: </span>
          <span className="text-muted-foreground">{block.text}</span>
        </p>
      );
    case "ul":
      return (
        <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm leading-relaxed marker:text-muted-foreground/60">
          {block.items.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
      );
    default:
      return <p className="text-sm leading-relaxed text-foreground/90">{block.text}</p>;
  }
}

export function JobDescription({ text }: { text: string }) {
  const { t } = useTranslation("dashboard");
  const sections = parseJobDescription(text);
  const [open, setOpen] = useState<Record<number, boolean>>({});
  const titled = sections.filter((s) => s.title).length;
  const isOpen = (index: number) => open[index] ?? index < 3;
  const allOpen = sections.every((_, index) => isOpen(index));
  if (!sections.length) return null;
  return (
    <div className="flex flex-col gap-3">
      {titled > 3 && (
        <button
          type="button"
          className="w-fit text-xs font-medium text-muted-foreground hover:text-foreground"
          onClick={() => setOpen(Object.fromEntries(sections.map((_, i) => [i, !allOpen])))}
        >
          {allOpen ? t("openings.collapseSections") : t("openings.expandSections")}
        </button>
      )}
      {sections.map((section, index) =>
        section.title ? (
          <section key={index} className="rounded-xl border bg-muted/20">
            <button
              type="button"
              aria-expanded={isOpen(index)}
              onClick={() => setOpen({ ...open, [index]: !isOpen(index) })}
              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
            >
              <h3 className="text-sm font-semibold">{section.title}</h3>
              <ChevronDown
                className={cn("size-4 shrink-0 text-muted-foreground transition-transform", isOpen(index) && "rotate-180")}
              />
            </button>
            {isOpen(index) && (
              <div className="flex flex-col gap-3 border-t px-4 py-4">
                {section.blocks.map((block, i) => (
                  <BlockView key={i} block={block} />
                ))}
              </div>
            )}
          </section>
        ) : (
          <div key={index} className="flex flex-col gap-3">
            {section.blocks.map((block, i) => (
              <BlockView key={i} block={block} />
            ))}
          </div>
        ),
      )}
    </div>
  );
}
