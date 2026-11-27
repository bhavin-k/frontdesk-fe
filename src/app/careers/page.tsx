import { CareerDirectory } from "@/features/careers/public-careers";
export const metadata = {
  title: "Careers",
  robots: { index: true, follow: true },
};
export default function Page() {
  return <CareerDirectory />;
}
