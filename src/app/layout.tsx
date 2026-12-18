import type { Metadata } from "next";
import { Onest } from "next/font/google";
import type { ReactNode } from "react";
import { authCopy } from "@/lib/copy";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";

const onest = Onest({
  subsets: ["latin"],
  variable: "--font-onest",
  display: "swap",
});

export const metadata: Metadata = {
  title: authCopy.brand,
  description: authCopy.description,
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={onest.variable} suppressHydrationWarning>
      <body>
        {/* Only the theme is global; data, i18n and toast providers load with the dashboard and careers layouts. */}
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
