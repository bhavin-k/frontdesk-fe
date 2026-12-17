import { Overview } from "@/features/dashboard/overview";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { UploadAccess } from "@/features/ats/upload-access";
export default function OverviewPage() {
  return <div className="space-y-5">
    <nav aria-label="Hiring shortcuts" className="flex flex-wrap gap-2">
      <UploadAccess />
      <Button variant="outline" render={<Link href="/dashboard/pipeline" />}>Pipeline</Button>
      <Button variant="outline" render={<Link href="/dashboard/review" />}>Review</Button>
      <Button variant="ghost" render={<Link href="/dashboard/analytics" />}>Hiring analytics</Button>
    </nav>
    <Overview />
  </div>;
}
