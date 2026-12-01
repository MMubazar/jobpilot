import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Hanken_Grotesk } from "next/font/google";
import { MotionProviders } from "@/components/motion/providers";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  axes: ["wdth", "opsz"],
});

const hanken = Hanken_Grotesk({
  variable: "--font-hanken",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "JobPilot", template: "%s · JobPilot" },
  description: "Your AI job hunter: scans job boards, scores every posting against your CV, and writes tailored applications.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e8ece3" },
    { media: "(prefers-color-scheme: dark)", color: "#0d1d19" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${bricolage.variable} ${hanken.variable} h-full`}>
      <body className="flex min-h-full flex-col">
        <MotionProviders>
          <SiteHeader />
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 sm:px-8">{children}</main>
          <footer className="no-print mx-auto w-full max-w-6xl px-4 py-8 text-sm text-ink-faint sm:px-8">
            Listings come from the public APIs of Remotive, Remote OK, Arbeitnow and Himalayas. Each posting links back to its source.
          </footer>
        </MotionProviders>
      </body>
    </html>
  );
}
