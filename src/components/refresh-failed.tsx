"use client";

import { useTranslation } from "react-i18next";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

/** Shown above content that is still usable after a background refetch failed. */
export function RefreshFailed({ retry, retrying }: { retry: () => void; retrying?: boolean }) {
  const { t } = useTranslation("common");
  return (
    <Alert role="status">
      <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
        {t("loading.refreshFailed")}
        <Button size="sm" variant="outline" onClick={retry} loading={retrying}>{t("loading.retry")}</Button>
      </AlertDescription>
    </Alert>
  );
}
