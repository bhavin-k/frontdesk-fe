"use client";
import { useTranslation } from "react-i18next";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { ErrorNotice } from "@/features/dashboard/ui";
import type { Member } from "@/features/recruitment/types";
import { useWorkspaceAction } from "./hooks";

export function MemberRoleSelect({ member }: { member: Member }) {
  const { t } = useTranslation("workspace");
  const action = useWorkspaceAction();
  return (
    <div className="flex flex-col gap-2">
      <NativeSelect
        aria-label={t("role")}
        value={member.role}
        disabled={action.busy || action.role !== "admin"}
        onChange={(e) => {
          void action.run(`/members/${member.user_id}`, "PATCH", {
            role: e.target.value,
          });
        }}
      >
        {["admin", "manager", "recruiter", "viewer"].map((role) => (
          <NativeSelectOption key={role} value={role}>
            {t(`roles.${role}`)}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      {action.error && <ErrorNotice error={action.error} />}
    </div>
  );
}
