"use client";

import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { FileUp } from "lucide-react";
import { apiWithStatus } from "./api";
import type { Upload } from "./types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/field";
import { Alert, AlertDescription } from "@/components/ui/alert";

type BatchFile = {
  id: string;
  file: File;
  status: "queued" | "uploading" | "uploaded" | "duplicate" | "failed";
  error?: string;
};
export function CVUpload({
  base,
  openingId,
  onUploaded,
}: {
  base: string;
  openingId: string;
  onUploaded: (upload: Upload, duplicate: boolean) => void;
}) {
  const { t } = useTranslation("workspace");
  const [files, setFiles] = useState<BatchFile[]>([]);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const [error, setError] = useState("");
  function select(selected: FileList | null) {
    if (!selected || running.current) return;
    if (selected.length > 50) {
      setError(t("tooMany"));
      return;
    }
    setError("");
    setFiles(
      Array.from(selected).map((file) => ({
        id: crypto.randomUUID(),
        file,
        status: "queued",
      })),
    );
  }
  async function upload(retry: boolean) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError("");
    const pending = files.filter((f) =>
      retry ? f.status === "failed" : f.status === "queued",
    );
    try {
      for (const item of pending) {
        setFiles((rows) =>
          rows.map((f) =>
            f.id === item.id
              ? { ...f, status: "uploading", error: undefined }
              : f,
          ),
        );
        try {
          if (!item.file.size || item.file.size > 10 * 1024 * 1024)
            throw new Error(t("bulkHint"));
          const data = new FormData();
          data.set("file", item.file);
          const result = await apiWithStatus<Upload>(
            `${base}/openings/${openingId}/cv-uploads`,
            {
              method: "POST",
              headers: { "Idempotency-Key": item.id },
              body: data,
            },
          );
          setFiles((rows) =>
            rows.map((f) =>
              f.id === item.id
                ? {
                    ...f,
                    status: result.status === 200 ? "duplicate" : "uploaded",
                    error: undefined,
                  }
                : f,
            ),
          );
          onUploaded(result.data, result.status === 200);
        } catch (cause) {
          setFiles((rows) =>
            rows.map((f) =>
              f.id === item.id
                ? {
                    ...f,
                    status: "failed",
                    error: cause instanceof Error ? cause.message : t("failed"),
                  }
                : f,
            ),
          );
        }
      }
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  return (
    <div className="flex flex-col gap-4">
      <Field
        className="rounded-2xl border border-dashed bg-muted/20 p-5"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          select(e.dataTransfer.files);
        }}
      >
        <FieldLabel
          htmlFor="cv-files"
          className="flex flex-col items-center gap-3"
        >
          <FileUp className="size-10 text-muted-foreground" />
          <span>{t("bulkTitle")}</span>
        </FieldLabel>
        <p className="text-xs text-muted-foreground">{t("bulkHint")}</p>
        <Input
          id="cv-files"
          type="file"
          multiple
          disabled={busy}
          accept=".pdf,.docx,.doc,.jpeg,.jpg,.png"
          onChange={(e) => select(e.target.files)}
        />
      </Field>
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <ul
        className="flex max-h-80 flex-col gap-2 overflow-auto"
        aria-live="polite"
      >
        {files.map((item) => (
          <li key={item.id} className="rounded-xl border p-3 text-sm">
            <div className="flex justify-between gap-3">
              <span className="break-all">{item.file.name}</span>
              <span className="shrink-0">{t(item.status)}</span>
            </div>
            {item.error && (
              <p className="mt-1 text-xs text-destructive">{item.error}</p>
            )}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button
          disabled={busy || !files.some((f) => f.status === "queued")}
          loading={busy}
          onClick={() => {
            void upload(false);
          }}
        >
          {t("upload")}
        </Button>
        {files.some((f) => f.status === "failed") && (
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => {
              void upload(true);
            }}
          >
            {t("retry")}
          </Button>
        )}
        <Button
          variant="ghost"
          disabled={busy}
          onClick={() =>
            setFiles((rows) =>
              rows.filter(
                (f) => f.status !== "uploaded" && f.status !== "duplicate",
              ),
            )
          }
        >
          {t("clear")}
        </Button>
      </div>
    </div>
  );
}
