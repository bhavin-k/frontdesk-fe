import { CandidateBooking } from "@/features/ats/candidate-booking";

export const metadata = {
  title: "Screening booking",
  robots: { index: false, follow: false },
  referrer: "no-referrer" as const,
};

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <CandidateBooking token={token} />;
}
