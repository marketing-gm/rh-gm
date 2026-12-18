import type { Metadata } from "next";
import { Inter, Poppins } from "next/font/google";
import "./globals.css";
import { getSiteUrl, SITE_NAME } from "@/lib/site";
import AnalyticsClient from "@/components/AnalyticsClient";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
// Títulos e rótulos: Poppins, a mesma família geométrica do logo do Grupo Mota.
// Texto corrido: Inter.
const display = Poppins({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
  weight: ["300", "400", "500", "600", "700"],
  style: ["normal", "italic"],
});

const DESCRIPTION =
  "Construa sua carreira na empresa que transforma vidas pela educação. Conheça as vagas abertas no Grupo Mota.";

export const metadata: Metadata = {
  // Base dos links absolutos (imagem de compartilhamento, canonical etc.)
  metadataBase: new URL(getSiteUrl()),
  title: "Carreiras | Grupo Mota",
  description: DESCRIPTION,
  applicationName: SITE_NAME,
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: SITE_NAME,
    title: "Carreiras | Grupo Mota",
    description: DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: "Carreiras | Grupo Mota",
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
