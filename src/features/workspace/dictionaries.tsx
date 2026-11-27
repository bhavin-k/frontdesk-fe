"use client";
import { useTranslation } from "react-i18next";
import { PageIntro, ErrorNotice, useResource } from "@/features/dashboard/ui";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { Field, FieldLabel, FieldGroup } from "@/components/ui/field";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { useWorkspaceAction } from "./hooks";

const categories = [
  "departments",
  "degrees",
  "job_types",
  "rejection_reasons",
  "tags",
];
export function CompanyDictionaries() {
  const { t } = useTranslation("workspace");
  const rows = useResource<{
    items: { id: string; label: string; category: string; archived: boolean }[];
  }>("/dictionaries");
  const action = useWorkspaceAction();
  const manage = action.role === "admin" || action.role === "manager";
  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    if (
      await action.run("/dictionaries", "POST", {
        category: data.get("category"),
        label: data.get("label"),
      })
    )
      form.reset();
  }
  return (
    <div className="flex flex-col gap-6">
      <PageIntro
        title={t("dictionaries")}
        description={t("dictionariesDescription")}
      />
      {rows.error && <ErrorNotice error={rows.error} />}
      {action.error && <ErrorNotice error={action.error} />}
      {manage && (
        <Card>
          <CardContent className="pt-5">
            <form onSubmit={submit}>
              <fieldset disabled={action.busy}>
                <FieldGroup>
                  <Field>
                    <FieldLabel htmlFor="dictionary-category">
                      {t("category")}
                    </FieldLabel>
                    <NativeSelect id="dictionary-category" name="category">
                      {categories.map((c) => (
                        <NativeSelectOption key={c} value={c}>
                          {t(`categories.${c}`)}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="dictionary-label">
                      {t("label")}
                    </FieldLabel>
                    <Input
                      id="dictionary-label"
                      name="label"
                      required
                      maxLength={100}
                    />
                  </Field>
                  <Button type="submit" loading={action.busy}>
                    {t("add")}
                  </Button>
                </FieldGroup>
              </fieldset>
            </form>
          </CardContent>
        </Card>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {categories.map((c) => (
          <Card key={c}>
            <CardHeader>
              <CardTitle>{t(`categories.${c}`)}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {rows.data?.items
                .filter((r) => r.category === c && !r.archived)
                .map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between gap-2"
                  >
                    <span className="text-sm">{r.label}</span>
                    {manage && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={action.busy}
                        onClick={() => {
                          void action.run(`/dictionaries/${r.id}`, "DELETE");
                        }}
                      >
                        {t("archive")}
                      </Button>
                    )}
                  </div>
                ))}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
