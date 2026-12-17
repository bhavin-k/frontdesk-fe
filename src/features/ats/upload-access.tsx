"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useBusiness } from "@/features/dashboard/business-context";

export function UploadAccess() {
  const { business } = useBusiness();
  if (!business || business.role === "viewer") return null;
  return <Button render={<Link href="/dashboard/document-intake" />}>Upload CVs or JDs</Button>;
}
