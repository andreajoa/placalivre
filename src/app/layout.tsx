import { Ajuda } from "@/components/Ajuda";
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

const appUrl = process.env.APP_URL || "https://placalivre.click";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: "Consultar placa de veículo grátis e Tabela FIPE | PlacaLivre",
    template: "%s · PlacaLivre",
  },
  description: "Consulte a placa de carro, moto ou caminhão e confira a Tabela FIPE por modelo, ano e versão. Compare o preço do anúncio com o histórico mensal.",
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
    url: appUrl, images:["/images/hero-carro-3d.jpg"],
    title: "Consultar placa grátis e preço na Tabela FIPE | PlacaLivre",
    description: "Confira dados do carro usado, compare versões e consulte o preço de referência por ano-modelo.",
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
        email: "contato@placalivre.click",
        logo: siteUrl+"/icon-512.png",
        mainEntityOfPage: siteUrl+"/sobre",
        url: siteUrl,
        description:
          "Consulta de veículos usados por placa e pesquisa da Tabela FIPE por marca, modelo, versão e ano.",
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
          <Ajuda />
        </AnalyticsProvider>
      </body>
    </html>
  );
}
