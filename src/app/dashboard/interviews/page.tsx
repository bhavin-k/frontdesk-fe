"use client";

import { useTranslation } from "react-i18next";
import { ComingSoon } from "@/components/coming-soon";
import { PageIntro } from "@/features/dashboard/ui";

export default function Page() {
  const { t } = useTranslation("interviews");
  return (
    <div className="flex flex-col gap-6">
      <PageIntro title={t("title")} />
      <ComingSoon
        badge={t("roadmap.badge")}
        title={t("roadmap.title")}
        description={t("roadmap.intro")}
        points={t("roadmap.steps", { returnObjects: true }) as string[]}
        note={t("roadmap.note")}
      />
    </div>
  );
}
