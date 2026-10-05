import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Mona_Sans } from "next/font/google";
import { PointerFx } from "@/components/motion/pointer-fx";
import "./globals.css";

// Platform type (DESIGN.md → "Night"): Mona Sans at its expanded width for
// display and the wordmark (the width axis also animates on the landing
// page), Inter for interface text, JetBrains Mono for timecodes and money.
const mona = Mona_Sans({ variable: "--font-mona", subsets: ["latin"], axes: ["wdth"], display: "swap" });
const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const jetbrains = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: { default: "Dailies · portfolio and client delivery for video editors", template: "%s · Dailies" },
  description:
    "A portfolio site that looks like yours, plus watermarked review, timestamped comments, invoices and paid unlocks for every client.",
  applicationName: "Dailies",
  appleWebApp: { title: "Dailies", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = { themeColor: "#0b0b0c", colorScheme: "dark" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${mona.variable} ${inter.variable} ${jetbrains.variable}`}>
      <body className="min-h-screen">
        {children}
        <PointerFx />
      </body>
    </html>
  );
}
