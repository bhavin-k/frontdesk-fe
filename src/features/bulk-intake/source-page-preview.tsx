import Image from "next/image";
import { ZoomIn } from "lucide-react";
import { useId, useRef, useState, type PointerEvent } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";

type Highlight = { x: number; y: number; width: number; height: number };

type Props = {
  image: string;
  width: number;
  height: number;
  page: number;
  highlights: Highlight[];
  magnify: boolean;
};

const lensDiameter = 176;
const lensZoom = 2.2;

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

export function SourcePagePreview({ image, width, height, page, highlights, magnify }: Props): React.JSX.Element {
  const { t } = useTranslation("dashboard");
  const [zoomed, setZoomed] = useState(false);
  const viewportId = useId();
  const lens = useRef<HTMLDivElement>(null);
  const lensPage = useRef<HTMLDivElement>(null);

  function positionLens(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || !lens.current || !lensPage.current) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const diameter = Math.min(lensDiameter, rect.width, rect.height);
    const radius = diameter / 2;
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const lensLeft = clamp(x - radius, 0, rect.width - diameter);
    const lensTop = clamp(y - radius, 0, rect.height - diameter);
    const pageLeft = clamp(radius - x * lensZoom, diameter - rect.width * lensZoom, 0);
    const pageTop = clamp(radius - y * lensZoom, diameter - rect.height * lensZoom, 0);

    lens.current.style.width = `${diameter}px`;
    lens.current.style.height = `${diameter}px`;
    lens.current.style.transform = `translate(${lensLeft}px, ${lensTop}px)`;
    lensPage.current.style.width = `${rect.width}px`;
    lensPage.current.style.transform = `translate(${pageLeft}px, ${pageTop}px) scale(${lensZoom})`;
    lens.current.style.visibility = "visible";
  }

  function hideLens() {
    if (lens.current) lens.current.style.visibility = "hidden";
  }

  function pageImage(alt: string) {
    return <>
      <Image unoptimized src={image} alt={alt} width={width} height={height}
        draggable={false} className="block h-auto w-full" />
      {highlights.map((box, index) => <span key={index} aria-hidden="true"
        className="pointer-events-none absolute rounded-xs bg-amber-300/40 ring-1 ring-inset ring-amber-500"
        style={{ left: box.x * 100 + "%", top: box.y * 100 + "%", width: box.width * 100 + "%", height: box.height * 100 + "%" }} />)}
    </>;
  }

  const lensEnabled = magnify && !zoomed;
  return <div className="space-y-2">
    {magnify && <div className="flex flex-wrap items-center justify-between gap-2">
      {zoomed
        ? <p className="text-xs text-muted-foreground">{t("phase2.zoomScrollHint")}</p>
        : <p className="hidden text-xs text-muted-foreground [@media(hover:hover)]:block">{t("phase2.zoomHoverHint")}</p>}
      <Button size="xs" variant={zoomed ? "secondary" : "outline"} className="ml-auto" aria-controls={viewportId}
        aria-pressed={zoomed} onClick={() => setZoomed(!zoomed)}>
        <ZoomIn aria-hidden="true" />{t("phase2.zoomPage")}
      </Button>
    </div>}
    <div id={viewportId} role={zoomed ? "region" : undefined} aria-label={zoomed ? t("phase2.zoomedSourcePage") : undefined}
      tabIndex={zoomed ? 0 : undefined} className={zoomed
        ? "max-h-[70vh] overflow-auto rounded-md border focus-visible:outline-2 focus-visible:outline-primary"
        : "overflow-hidden rounded-md border"}>
      <div className={zoomed ? "relative w-[200%]" : lensEnabled ? "relative cursor-crosshair" : "relative"}
        onPointerEnter={lensEnabled ? positionLens : undefined}
        onPointerMove={lensEnabled ? positionLens : undefined}
        onPointerLeave={hideLens} onPointerCancel={hideLens}>
        {pageImage(`Source document, page ${page}`)}
        {lensEnabled && <div ref={lens} aria-hidden="true"
          className="pointer-events-none invisible absolute left-0 top-0 z-10 overflow-hidden rounded-full bg-white shadow-lg shadow-black/60 ring-2 ring-white">
          <div ref={lensPage} className="absolute left-0 top-0 origin-top-left">
            {pageImage("")}
          </div>
        </div>}
      </div>
    </div>
  </div>;
}
