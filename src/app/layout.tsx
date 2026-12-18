import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans, Space_Grotesk } from "next/font/google";
import { AnalyticsProvider } from "@/components/AnalyticsProvider";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { TopConversionTicker } from "@/components/TopConversionTicker";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space",
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});

const appUrl = process.env.APP_URL || "https://placalivre.nexaclouds.online";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: "PlacaLivre — Consultar Placa Grátis, Tabela FIPE, Leilão, Sinistro e Raio-X",
    template: "%s · PlacaLivre",
  },
  description:
    "Consulte placas grátis no Brasil com linguagem simples: Tabela FIPE, problemas crônicos, consumo INMETRO, recalls, TCO nos 27 estados, tradutor de laudos, copiloto de vistoria IA e dossiê oficial de leilão, sinistro, gravame e Renajud.",
  keywords: [
    "consultar placa",
    "puxar placa",
    "consultar placa gratis",
    "consulta veicular",
    "como saber se o carro e de leilao pela placa",
    "consultar leilao pela placa",
    "tabela fipe pela placa",
    "consultar sinistro pela placa",
    "consultar gravame pela placa",
    "consultar renajud pela placa",
    "alternativa olho no carro",
    "problemas cronicos carros usados",
    "tradutor de laudo cautelar",
  ],
  alternates: {
    canonical: appUrl,
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
    ],
    shortcut: ["/favicon.ico"],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  manifest: "/manifest.json",
  openGraph: {
    title: "PlacaLivre — Consultar Placa Grátis e Semáforo Inteligente do Carro",
    description:
      "Descubra se o carro usado vale a compra em português claro: FIPE, crônicos, leilão, sinistro, multas, tradutor de laudos e vistoria presencial com IA.",
    type: "website",
    locale: "pt_BR",
  },
};

export const viewport: Viewport = {
  themeColor: "#059669",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const siteUrl = appUrl.replace(/\/$/, "");
  const orgAndSiteLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${siteUrl}/#organization`,
        name: "PlacaLivre",
        url: siteUrl,
        description:
          "Plataforma brasileira de consulta veicular pela placa em português claro: Raio-X grátis com FIPE, problemas crônicos, TCO nos 27 estados, tradutor de laudos e dossiê de leilão, sinistro, Renajud e gravame.",
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        url: siteUrl,
        name: "PlacaLivre",
        inLanguage: "pt-BR",
        publisher: { "@id": `${siteUrl}/#organization` },
        potentialAction: {
          "@type": "SearchAction",
          target: `${siteUrl}/placa/{search_term_string}`,
          "query-input": "required name=search_term_string",
        },
      },
    ],
  };

  return (
    <html
      lang="pt-BR"
      className={`${spaceGrotesk.variable} ${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body className="flex min-h-[100dvh] flex-col bg-[#F6F7F8] text-[#0D1117]">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(orgAndSiteLd) }}
        />
        <AnalyticsProvider>
          <TopConversionTicker />
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
        </AnalyticsProvider>
      </body>
    </html>
  );
}
