"use client";

import { useState, type SubmitEvent } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { ErrorNotice } from "@/features/dashboard/ui";
import { api } from "@/features/recruitment/api";

const openingFields = ["current_city", "notice_period", "expected_salary", "relocation", "work_mode"] as const;

type Props = {
  base: string;
  opening: string;
  selected: string[];
  refresh: () => Promise<unknown>;
};

export function ScreeningInformation({ base, opening, selected, refresh }: Props) {
  const { t } = useTranslation("dashboard");
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<Error>();

  async function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget).getAll("field");
    setPending(true);
    setSaved(false);
    setError(undefined);
    try {
      await api(`${base}/ats/openings/${opening}/screening-information`, {
        method: "PATCH", body: JSON.stringify({ fields }),
      });
      await refresh();
      setSaved(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause : new Error(t("screeningInformation.saveFailed")));
    } finally {
      setPending(false);
    }
  }

  return <form className="space-y-3 rounded-xl border bg-card p-5" onSubmit={(event) => void save(event)}>
    <h2 className="font-semibold">{t("screeningInformation.title")}</h2>
    <p className="text-sm text-muted-foreground">{t("screeningInformation.hint")}</p>
    <fieldset disabled={pending} className="grid gap-2 sm:grid-cols-2" onChange={() => setSaved(false)}>
      <legend className="sr-only">{t("screeningInformation.title")}</legend>
      {openingFields.map((field) => <label key={field} className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="field" value={field} defaultChecked={selected.includes(field)} />
        {t(`screeningInformation.fields.${field}`)}
      </label>)}
    </fieldset>
    {error && <ErrorNotice error={error} />}
    {saved && <p role="status" className="text-sm">{t("screeningInformation.saved")}</p>}
    <Button type="submit" variant="outline" loading={pending}>{t("screeningInformation.save")}</Button>
  </form>;
}
