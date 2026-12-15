import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import "./globals.css";
import { getSiteUrl, SITE_NAME } from "@/lib/site";
import AnalyticsClient from "@/components/AnalyticsClient";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
// Títulos: serifa de alto contraste, a mais próxima do logo do grupo (que fica só no logo).
// Texto corrido, botões e rótulos: Inter.
const display = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
  weight: ["600", "700", "800"],
});

const DESCRIPTION =
  "Construa sua carreira na empresa que transforma vidas pela educação. Conheça as vagas abertas no CPPEM | Grupo Educacional.";

export const metadata: Metadata = {
  // Base dos links absolutos (imagem de compartilhamento, canonical etc.)
  metadataBase: new URL(getSiteUrl()),
  title: "Carreiras · CPPEM | Grupo Educacional",
  description: DESCRIPTION,
  applicationName: SITE_NAME,
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: SITE_NAME,
    title: "Carreiras · CPPEM | Grupo Educacional",
    description: DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: "Carreiras · CPPEM | Grupo Educacional",
    description: DESCRIPTION,
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning className={`${inter.variable} ${display.variable}`}>
      <body>
        {children}
        <AnalyticsClient />
      </body>
    </html>
  );
}
