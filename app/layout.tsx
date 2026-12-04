import type { Metadata } from "next";
import { Inter_Tight, Inter, JetBrains_Mono, Caveat } from "next/font/google";
import "./globals.css";

const interTight = Inter_Tight({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-vg-display",
});
const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-vg-text",
});
const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-vg-mono",
});
const caveat = Caveat({
  subsets: ["latin"],
  weight: ["500", "700"],
  variable: "--font-vg-hand",
});

export const metadata: Metadata = {
  title: "VIGIE — brouillon de NCR, avec preuves",
  description:
    "Cas d'école fictif construit sur les API Mistral (vision, OCR, voix) : le modèle propose, le MRB dispose. Aucun client réel.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr">
      <body
        className={`${interTight.variable} ${inter.variable} ${jetbrains.variable} ${caveat.variable}`}
        style={{
          ["--vg-font-display" as string]:
            "var(--font-vg-display), Inter, system-ui, sans-serif",
          ["--vg-font-text" as string]:
            "var(--font-vg-text), system-ui, sans-serif",
          ["--vg-font-mono" as string]:
            "var(--font-vg-mono), ui-monospace, monospace",
          ["--vg-font-hand" as string]: "var(--font-vg-hand), cursive",
        }}
      >
        {children}
      </body>
    </html>
  );
}
