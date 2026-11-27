"use client";

import { useTranslation } from "react-i18next";
import { PageIntro, ErrorNotice, useResource } from "@/features/dashboard/ui";
import { useBusiness } from "@/features/dashboard/business-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { Card, CardContent } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { TableCardSkeleton } from "@/components/loading-skeletons";
import { useWorkspaceAction } from "./hooks";

type Preferences = {
  revision: number;
  interviewer_name: string;
  language: string;
  duration_minutes: number;
  start_hour: number;
  end_hour: number;
  weekdays: number[];
  introduction: string;
};
export function InterviewerPreferences() {
  const { t } = useTranslation("interviews");
  const { base } = useBusiness();
  const data = useResource<Preferences>("/agent-settings");
  const action = useWorkspaceAction();
  const manage = action.role === "admin" || action.role === "manager";
  async function save(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!data.data) return;
    const fields = new FormData(event.currentTarget);
    await action.run("/agent-settings", "PATCH", {
      expected_revision: data.data.revision,
      interviewer_name: fields.get("name"),
      language: fields.get("language"),
      duration_minutes: Number(fields.get("duration")),
      start_hour: Number(fields.get("start")),
      end_hour: Number(fields.get("end")),
      weekdays: fields.getAll("weekday").map(Number),
      introduction: fields.get("introduction"),
    });
  }
  return (
    <div className="flex flex-col gap-6">
      <PageIntro
        title={t("preferences")}
        description={t("preferencesDescription")}
      />
      {data.error && <ErrorNotice error={data.error} />}
      {data.isPending ? (
        <TableCardSkeleton />
      ) : (
        data.data && (
          <Card>
            <CardContent className="pt-6">
              <form key={`${base}:${data.data.revision}`} onSubmit={save}>
                <fieldset disabled={!manage || action.busy}>
                  <FieldGroup>
                    <p className="text-sm text-muted-foreground">
                      {t("availabilityNote")}
                    </p>
                    <Field>
                      <FieldLabel htmlFor="interviewer-name">
                        {t("name")}
                      </FieldLabel>
                      <Input
                        id="interviewer-name"
                        name="name"
                        minLength={2}
                        maxLength={100}
                        defaultValue={data.data.interviewer_name}
                        required
                      />
                    </Field>
                    <div className="grid gap-4 md:grid-cols-2">
                      <Field>
                        <FieldLabel htmlFor="interviewer-language">
                          {t("language")}
                        </FieldLabel>
                        <NativeSelect
                          id="interviewer-language"
                          name="language"
                          defaultValue={data.data.language}
                        >
                          {["en-IN", "hi-IN", "gu-IN"].map((v) => (
                            <NativeSelectOption key={v} value={v}>
                              {t(v)}
                            </NativeSelectOption>
                          ))}
                        </NativeSelect>
                      </Field>
                      <Field>
                        <FieldLabel htmlFor="interviewer-duration">
                          {t("duration")}
                        </FieldLabel>
                        <Input
                          id="interviewer-duration"
                          name="duration"
                          type="number"
                          min={15}
                          max={60}
                          defaultValue={data.data.duration_minutes}
                          required
                        />
                      </Field>
                      <Field>
                        <FieldLabel htmlFor="interviewer-start">
                          {t("startHour")}
                        </FieldLabel>
                        <Input
                          id="interviewer-start"
                          name="start"
                          type="number"
                          min={8}
                          max={19}
                          defaultValue={data.data.start_hour}
                          required
                        />
                      </Field>
                      <Field>
                        <FieldLabel htmlFor="interviewer-end">
                          {t("endHour")}
                        </FieldLabel>
                        <Input
                          id="interviewer-end"
                          name="end"
                          type="number"
                          min={9}
                          max={20}
                          defaultValue={data.data.end_hour}
                          required
                        />
                      </Field>
                    </div>
                    <fieldset>
                      <legend className="mb-3 text-sm font-medium">
                        {t("days")}
                      </legend>
                      <div className="flex flex-wrap gap-4">
                        {[0, 1, 2, 3, 4, 5, 6].map((day) => (
                          <label
                            key={day}
                            className="flex items-center gap-2 text-sm"
                          >
                            <input
                              type="checkbox"
                              name="weekday"
                              value={day}
                              defaultChecked={data.data!.weekdays.includes(day)}
                            />
                            {t(`weekdays.${day}`)}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                    <Field>
                      <FieldLabel htmlFor="interviewer-intro">
                        {t("introduction")}
                      </FieldLabel>
                      <Textarea
                        id="interviewer-intro"
                        name="introduction"
                        maxLength={2000}
                        defaultValue={data.data.introduction}
                      />
                    </Field>
                    {action.error && <ErrorNotice error={action.error} />}
                    {manage && (
                      <Button type="submit" loading={action.busy}>
                        {t("savePreferences")}
                      </Button>
                    )}
                  </FieldGroup>
                </fieldset>
              </form>
            </CardContent>
          </Card>
        )
      )}
    </div>
  );
}
