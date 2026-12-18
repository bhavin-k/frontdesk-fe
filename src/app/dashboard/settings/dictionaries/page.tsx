"use client";

import { useTranslation } from "react-i18next";
import { ComingSoon } from "@/components/coming-soon";

export default function Page() {
  const { t } = useTranslation("dashboard");
  return (
    <ComingSoon
      badge={t("comingSoon.badge")}
      title={t("comingSoon.dictionaries.title")}
      description={t("comingSoon.dictionaries.description")}
      points={t("comingSoon.dictionaries.points", { returnObjects: true }) as string[]}
    />
  );
}
