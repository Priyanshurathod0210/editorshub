import type { Metadata, Viewport } from "next";
import { Instrument_Sans, Instrument_Serif, JetBrains_Mono } from "next/font/google";
import "./globals.css";

// Platform type (DESIGN.md → "Sundown"): Instrument Sans for UI and the
// wordmark, Instrument Serif for display headlines, JetBrains Mono for
// timecodes, money and anything tabular.
const sans = Instrument_Sans({ variable: "--font-instrument-sans", subsets: ["latin"], axes: ["wdth"] });
const serif = Instrument_Serif({ variable: "--font-instrument-serif", subsets: ["latin"], weight: "400", style: ["normal", "italic"] });
const jetbrains = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Dailies — portfolio and client delivery for video editors", template: "%s · Dailies" },
  description:
    "A portfolio site that looks like yours, plus watermarked review, timestamped comments, invoices and paid unlocks for every client.",
  applicationName: "Dailies",
  appleWebApp: { title: "Dailies", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = { themeColor: "#0d0c0b" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${serif.variable} ${jetbrains.variable}`}>
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
